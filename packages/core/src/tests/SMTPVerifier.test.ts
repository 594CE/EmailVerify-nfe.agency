import net from "net";
import { EventEmitter } from "events";
import { SMTPVerifier } from "../providers/verification/SMTPVerifier";

jest.mock("net");
jest.mock("@nfe/config", () => ({
  logger: { warn: jest.fn() }
}));

describe("SMTPVerifier", () => {
  let socketMock: any;

  beforeEach(() => {
    socketMock = new EventEmitter();
    socketMock.setTimeout = jest.fn();
    socketMock.write = jest.fn();
    socketMock.connect = jest.fn();
    socketMock.destroy = jest.fn();

    (net.Socket as unknown as jest.Mock).mockReturnValue(socketMock);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it("should handle a valid email (no catch-all)", async () => {
    const promise = SMTPVerifier.verify("user@example.com", "mx.example.com");

    socketMock.emit("data", Buffer.from("220 mx.example.com ESMTP\r\n"));
    expect(socketMock.write).toHaveBeenCalledWith(expect.stringMatching(/^EHLO/));

    socketMock.emit("data", Buffer.from("250-mx.example.com Hello\r\n250 SIZE 10000000\r\n"));
    expect(socketMock.write).toHaveBeenCalledWith(expect.stringMatching(/^MAIL FROM:/));

    socketMock.emit("data", Buffer.from("250 OK\r\n"));
    expect(socketMock.write).toHaveBeenCalledWith(expect.stringMatching(/^RCPT TO:<user@example.com>/));

    socketMock.emit("data", Buffer.from("250 Accepted\r\n"));
    expect(socketMock.write).toHaveBeenCalledWith(expect.stringMatching(/^RCPT TO:<.*@example.com>/));

    socketMock.emit("data", Buffer.from("550 No such user\r\n"));
    expect(socketMock.write).toHaveBeenCalledWith("QUIT\r\n");

    socketMock.emit("close");

    const result = await promise;
    expect(result).toEqual({ status: "valid", isCatchAll: false });
  });

  it("should detect a catch-all domain", async () => {
    const promise = SMTPVerifier.verify("user@example.com", "mx.example.com");

    socketMock.emit("data", Buffer.from("220 mx.example.com ESMTP\r\n"));
    socketMock.emit("data", Buffer.from("250-mx.example.com Hello\r\n250 SIZE 10000000\r\n"));
    socketMock.emit("data", Buffer.from("250 OK\r\n"));
    socketMock.emit("data", Buffer.from("250 Accepted\r\n"));
    socketMock.emit("data", Buffer.from("250 Accepted\r\n")); // Random user accepted

    socketMock.emit("close");

    const result = await promise;
    expect(result).toEqual({ status: "valid", isCatchAll: true });
  });

  it("should handle risky status (greylisting)", async () => {
    const promise = SMTPVerifier.verify("user@example.com", "mx.example.com");

    socketMock.emit("data", Buffer.from("220 mx.example.com ESMTP\r\n"));
    socketMock.emit("data", Buffer.from("250-mx.example.com Hello\r\n250 SIZE 10000000\r\n"));
    socketMock.emit("data", Buffer.from("250 OK\r\n"));
    socketMock.emit("data", Buffer.from("451 4.7.1 Greylisting in action\r\n"));
    socketMock.emit("close");

    const result = await promise;
    expect(result).toEqual({ status: "risky", isCatchAll: false });
  });

  it("should handle invalid user", async () => {
    const promise = SMTPVerifier.verify("user@example.com", "mx.example.com");

    socketMock.emit("data", Buffer.from("220 mx.example.com ESMTP\r\n"));
    socketMock.emit("data", Buffer.from("250-mx.example.com Hello\r\n250 SIZE 10000000\r\n"));
    socketMock.emit("data", Buffer.from("250 OK\r\n"));
    socketMock.emit("data", Buffer.from("550 No such user here\r\n"));
    socketMock.emit("close");

    const result = await promise;
    expect(result).toEqual({ status: "invalid", isCatchAll: false });
  });

  it("should handle socket timeout", async () => {
    const promise = SMTPVerifier.verify("user@example.com", "mx.example.com");

    socketMock.emit("timeout");

    const result = await promise;
    expect(result).toEqual({ status: "unknown", isCatchAll: false });
    expect(socketMock.destroy).toHaveBeenCalled();
  });

  it("should handle socket error", async () => {
    const promise = SMTPVerifier.verify("user@example.com", "mx.example.com");

    socketMock.emit("error", new Error("Connection failed"));

    const result = await promise;
    expect(result).toEqual({ status: "unknown", isCatchAll: false });
    expect(socketMock.destroy).toHaveBeenCalled();
  });
});
