import { VerificationService } from "../services/VerificationService";
import { SyntaxValidator } from "../providers/verification/SyntaxValidator";
import { DisposableDetector } from "../providers/verification/DisposableDetector";
import { DNSChecker } from "../providers/verification/DNSChecker";
import { SMTPVerifier } from "../providers/verification/SMTPVerifier";
import { ScoringEngine } from "../providers/verification/ScoringEngine";

jest.mock("../providers/verification/SyntaxValidator");
jest.mock("../providers/verification/DisposableDetector");
jest.mock("../providers/verification/DNSChecker");
jest.mock("../providers/verification/SMTPVerifier");
jest.mock("../providers/verification/ScoringEngine");

jest.mock("@nfe/config", () => ({
  redisConnection: {
    get: jest.fn(),
    setex: jest.fn(),
  },
  logger: {
    warn: jest.fn(),
  }
}));

describe("VerificationService", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should handle invalid syntax immediately", async () => {
    (SyntaxValidator.validate as jest.Mock).mockReturnValue(false);
    (ScoringEngine.calculate as jest.Mock).mockReturnValue({ score: 0, status: "invalid" });

    const result = await VerificationService.verifyEmail("invalid-email");

    expect(SyntaxValidator.validate).toHaveBeenCalledWith("invalid-email");
    expect(DisposableDetector.check).not.toHaveBeenCalled();
    expect(DNSChecker.check).not.toHaveBeenCalled();
    expect(SMTPVerifier.verify).not.toHaveBeenCalled();

    expect(ScoringEngine.calculate).toHaveBeenCalledWith({
      syntaxValid: false,
      isDisposable: false,
      isRoleAccount: false,
      hasMx: false,
      hasSpf: false,
      smtpStatus: "unknown",
      isCatchAll: false,
    });

    expect(result).toEqual({ score: 0, status: "invalid" });
  });

  it("should handle missing MX records", async () => {
    (SyntaxValidator.validate as jest.Mock).mockReturnValue(true);
    (DisposableDetector.check as jest.Mock).mockReturnValue({ isDisposable: false, isRoleAccount: false });
    (DNSChecker.check as jest.Mock).mockResolvedValue({ hasMx: false, mxRecords: [], hasSpf: false });
    (ScoringEngine.calculate as jest.Mock).mockReturnValue({ score: 0, status: "invalid" });

    const result = await VerificationService.verifyEmail("test@invalid.com");

    expect(SyntaxValidator.validate).toHaveBeenCalledWith("test@invalid.com");
    expect(DisposableDetector.check).toHaveBeenCalledWith("test@invalid.com");
    expect(DNSChecker.check).toHaveBeenCalledWith("invalid.com");
    expect(SMTPVerifier.verify).not.toHaveBeenCalled();

    expect(ScoringEngine.calculate).toHaveBeenCalledWith({
      syntaxValid: true,
      isDisposable: false,
      isRoleAccount: false,
      hasMx: false,
      hasSpf: false,
      smtpStatus: "unknown",
      isCatchAll: false,
    });

    expect(result).toEqual({ score: 0, status: "invalid" });
  });

  it("should perform full verification successfully", async () => {
    (SyntaxValidator.validate as jest.Mock).mockReturnValue(true);
    (DisposableDetector.check as jest.Mock).mockReturnValue({ isDisposable: false, isRoleAccount: false });
    (DNSChecker.check as jest.Mock).mockResolvedValue({
      hasMx: true,
      mxRecords: [{ exchange: "mail.valid.com", priority: 10 }],
      hasSpf: true
    });
    (SMTPVerifier.verify as jest.Mock).mockResolvedValue({ status: "valid", isCatchAll: false });
    (ScoringEngine.calculate as jest.Mock).mockReturnValue({ score: 100, status: "valid" });

    const result = await VerificationService.verifyEmail("test@valid.com");

    expect(SyntaxValidator.validate).toHaveBeenCalledWith("test@valid.com");
    expect(DisposableDetector.check).toHaveBeenCalledWith("test@valid.com");
    expect(DNSChecker.check).toHaveBeenCalledWith("valid.com");
    expect(SMTPVerifier.verify).toHaveBeenCalledWith("test@valid.com", "mail.valid.com");

    expect(ScoringEngine.calculate).toHaveBeenCalledWith({
      syntaxValid: true,
      isDisposable: false,
      isRoleAccount: false,
      hasMx: true,
      hasSpf: true,
      smtpStatus: "valid",
      isCatchAll: false,
    });

    expect(result).toEqual({ score: 100, status: "valid" });
  });

  it("should handle disposable emails properly", async () => {
    (SyntaxValidator.validate as jest.Mock).mockReturnValue(true);
    (DisposableDetector.check as jest.Mock).mockReturnValue({ isDisposable: true, isRoleAccount: false });
    (DNSChecker.check as jest.Mock).mockResolvedValue({
      hasMx: true,
      mxRecords: [{ exchange: "mail.disposable.com", priority: 10 }],
      hasSpf: true
    });
    (SMTPVerifier.verify as jest.Mock).mockResolvedValue({ status: "valid", isCatchAll: false });
    (ScoringEngine.calculate as jest.Mock).mockReturnValue({ score: 0, status: "disposable" });

    const result = await VerificationService.verifyEmail("test@disposable.com");

    expect(SyntaxValidator.validate).toHaveBeenCalledWith("test@disposable.com");
    expect(DisposableDetector.check).toHaveBeenCalledWith("test@disposable.com");
    expect(DNSChecker.check).toHaveBeenCalledWith("disposable.com");
    expect(SMTPVerifier.verify).toHaveBeenCalledWith("test@disposable.com", "mail.disposable.com");

    expect(ScoringEngine.calculate).toHaveBeenCalledWith({
      syntaxValid: true,
      isDisposable: true,
      isRoleAccount: false,
      hasMx: true,
      hasSpf: true,
      smtpStatus: "valid",
      isCatchAll: false,
    });

    expect(result).toEqual({ score: 0, status: "disposable" });
  });
});
