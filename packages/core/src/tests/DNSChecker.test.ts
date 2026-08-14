import { DNSChecker } from "../providers/verification/DNSChecker";
import dns from "dns";

import { redisConnection } from "@nfe/config";

jest.mock("dns", () => {
  return {
    resolveMx: jest.fn(),
    resolveTxt: jest.fn(),
  };
});

jest.mock("@nfe/config", () => {
  return {
    redisConnection: {
      get: jest.fn(),
      setex: jest.fn(),
    },
  };
});

describe("DNSChecker", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should return cached result if cache hits", async () => {
    const cachedResult = { hasMx: true, mxRecords: [{ exchange: "mx.example.com", priority: 10 }], hasSpf: true };
    (redisConnection.get as jest.Mock).mockResolvedValue(JSON.stringify(cachedResult));

    const result = await DNSChecker.check("example.com");

    expect(redisConnection.get).toHaveBeenCalledWith("dns:example.com");
    expect(result).toEqual(cachedResult);
    expect(dns.resolveMx).not.toHaveBeenCalled();
    expect(dns.resolveTxt).not.toHaveBeenCalled();
  });

  it("should resolve MX and TXT successfully if cache misses", async () => {
    (redisConnection.get as jest.Mock).mockResolvedValue(null);

    const mockMxRecords = [{ exchange: "mx.example.com", priority: 10 }];
    (dns.resolveMx as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(null, mockMxRecords));

    const mockTxtRecords = [["v=spf1 include:_spf.example.com ~all"]];
    (dns.resolveTxt as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(null, mockTxtRecords));

    const result = await DNSChecker.check("example.com");

    expect(redisConnection.get).toHaveBeenCalledWith("dns:example.com");
    expect(dns.resolveMx).toHaveBeenCalledWith("example.com", expect.any(Function));
    expect(dns.resolveTxt).toHaveBeenCalledWith("example.com", expect.any(Function));

    const expectedResult = { hasMx: true, mxRecords: mockMxRecords, hasSpf: true };
    expect(result).toEqual(expectedResult);
    expect(redisConnection.setex).toHaveBeenCalledWith("dns:example.com", 3600, JSON.stringify(expectedResult));
  });

  it("should handle MX lookup failure and proceed to TXT lookup", async () => {
    (redisConnection.get as jest.Mock).mockResolvedValue(null);

    (dns.resolveMx as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(new Error("MX Error"), null));

    const mockTxtRecords = [["v=spf1 include:_spf.example.com ~all"]];
    (dns.resolveTxt as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(null, mockTxtRecords));

    const result = await DNSChecker.check("example.com");

    expect(dns.resolveMx).toHaveBeenCalledWith("example.com", expect.any(Function));
    expect(dns.resolveTxt).toHaveBeenCalledWith("example.com", expect.any(Function));

    const expectedResult = { hasMx: false, mxRecords: [], hasSpf: true };
    expect(result).toEqual(expectedResult);
    expect(redisConnection.setex).toHaveBeenCalledWith("dns:example.com", 3600, JSON.stringify(expectedResult));
  });

  it("should handle TXT lookup failure and still return MX results", async () => {
    (redisConnection.get as jest.Mock).mockResolvedValue(null);

    const mockMxRecords = [{ exchange: "mx.example.com", priority: 10 }];
    (dns.resolveMx as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(null, mockMxRecords));

    (dns.resolveTxt as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(new Error("TXT Error"), null));

    const result = await DNSChecker.check("example.com");

    expect(dns.resolveMx).toHaveBeenCalledWith("example.com", expect.any(Function));
    expect(dns.resolveTxt).toHaveBeenCalledWith("example.com", expect.any(Function));

    const expectedResult = { hasMx: true, mxRecords: mockMxRecords, hasSpf: false };
    expect(result).toEqual(expectedResult);
    expect(redisConnection.setex).toHaveBeenCalledWith("dns:example.com", 3600, JSON.stringify(expectedResult));
  });

  it("should sort MX records by priority", async () => {
    (redisConnection.get as jest.Mock).mockResolvedValue(null);

    const mockMxRecords = [
      { exchange: "mx2.example.com", priority: 20 },
      { exchange: "mx1.example.com", priority: 10 },
      { exchange: "mx3.example.com", priority: 30 }
    ];
    (dns.resolveMx as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(null, mockMxRecords));
    (dns.resolveTxt as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(null, []));

    const result = await DNSChecker.check("example.com");

    expect(result.mxRecords).toEqual([
      { exchange: "mx1.example.com", priority: 10 },
      { exchange: "mx2.example.com", priority: 20 },
      { exchange: "mx3.example.com", priority: 30 }
    ]);
  });

  it("should handle redis cache errors gracefully", async () => {
    (redisConnection.get as jest.Mock).mockRejectedValue(new Error("Redis Get Error"));
    (redisConnection.setex as jest.Mock).mockRejectedValue(new Error("Redis Set Error"));

    const mockMxRecords = [{ exchange: "mx.example.com", priority: 10 }];
    (dns.resolveMx as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(null, mockMxRecords));
    const mockTxtRecords = [["v=spf1 include:_spf.example.com ~all"]];
    (dns.resolveTxt as unknown as jest.Mock).mockImplementation((domain: string, callback: any) => callback(null, mockTxtRecords));

    const result = await DNSChecker.check("example.com");

    expect(redisConnection.get).toHaveBeenCalledWith("dns:example.com");

    const expectedResult = { hasMx: true, mxRecords: mockMxRecords, hasSpf: true };
    expect(result).toEqual(expectedResult);

    expect(redisConnection.setex).toHaveBeenCalledWith("dns:example.com", 3600, JSON.stringify(expectedResult));
  });
});
