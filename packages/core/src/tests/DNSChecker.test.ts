import { DNSChecker } from "../providers/verification/DNSChecker";
import { redisConnection } from "@nfe/config";
import dns from "dns";

jest.mock("@nfe/config", () => ({
  redisConnection: {
    get: jest.fn(),
    setex: jest.fn(),
  },
}));

jest.mock("dns", () => {
  return {
    resolveMx: jest.fn((domain, cb) => cb(null, [{ exchange: "mx.example.com", priority: 10 }])),
    resolveTxt: jest.fn((domain, cb) => cb(null, [["v=spf1 include:_spf.example.com ~all"]])),
  };
});

describe("DNSChecker", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should ignore cache error when redis.get fails and continue with dns resolution", async () => {
    (redisConnection.get as jest.Mock).mockRejectedValueOnce(new Error("Redis get failed"));

    const result = await DNSChecker.check("example.com");

    expect(redisConnection.get).toHaveBeenCalledWith("dns:example.com");
    expect(result.hasMx).toBe(true);
    expect(result.hasSpf).toBe(true);
    expect(result.mxRecords).toEqual([{ exchange: "mx.example.com", priority: 10 }]);
  });

  it("should return cached result if cache hit", async () => {
    const cachedResult = { hasMx: false, mxRecords: [], hasSpf: false };
    (redisConnection.get as jest.Mock).mockResolvedValueOnce(JSON.stringify(cachedResult));

    const result = await DNSChecker.check("example.com");

    expect(redisConnection.get).toHaveBeenCalledWith("dns:example.com");
    expect(result).toEqual(cachedResult);
    // DNS should not be called
    expect(dns.resolveMx).not.toHaveBeenCalled();
  });

  it("should ignore cache set error", async () => {
    (redisConnection.get as jest.Mock).mockResolvedValueOnce(null);
    (redisConnection.setex as jest.Mock).mockRejectedValueOnce(new Error("Redis set failed"));

    const result = await DNSChecker.check("example.com");

    expect(redisConnection.setex).toHaveBeenCalled();
    expect(result.hasMx).toBe(true);
  });
});
