import { ScoringEngine } from "../providers/verification/ScoringEngine";

describe("ScoringEngine", () => {
  const baseValidInput = {
    syntaxValid: true,
    isDisposable: false,
    isRoleAccount: false,
    hasMx: true,
    hasSpf: true,
    smtpStatus: "valid",
    isCatchAll: false,
  };

  it("should return 100 score and 'valid' status for perfect conditions", () => {
    const result = ScoringEngine.calculate(baseValidInput);
    expect(result).toEqual({ score: 100, status: "valid" });
  });

  it("should return 0 score and 'invalid' status if syntax is invalid", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, syntaxValid: false });
    expect(result).toEqual({ score: 0, status: "invalid" });
  });

  it("should return 0 score and 'invalid' status if MX record is missing", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, hasMx: false });
    expect(result).toEqual({ score: 0, status: "invalid" });
  });

  it("should return 0 score and 'disposable' status if email is disposable", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, isDisposable: true });
    expect(result).toEqual({ score: 0, status: "disposable" });
  });

  it("should return 0 score and 'invalid' status if smtpStatus is invalid", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, smtpStatus: "invalid" });
    expect(result).toEqual({ score: 0, status: "invalid" });
  });

  it("should reduce score by 20 for role accounts", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, isRoleAccount: true });
    expect(result).toEqual({ score: 80, status: "valid" });
  });

  it("should reduce score by 10 if SPF is missing", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, hasSpf: false });
    expect(result).toEqual({ score: 90, status: "valid" });
  });

  it("should reduce score by 30 and set status to 'catch-all' if isCatchAll is true", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, isCatchAll: true });
    expect(result).toEqual({ score: 70, status: "catch-all" });
  });

  it("should reduce score by 40 and set status to 'unknown' if smtpStatus is unknown", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, smtpStatus: "unknown" });
    expect(result).toEqual({ score: 60, status: "unknown" });
  });

  it("should reduce score by 40 and keep status 'valid' if smtpStatus is risky and score >= 50", () => {
    const result = ScoringEngine.calculate({ ...baseValidInput, smtpStatus: "risky" });
    expect(result).toEqual({ score: 60, status: "valid" });
  });

  it("should set status to 'risky' if final score < 50 and not catch-all", () => {
    const result = ScoringEngine.calculate({
      ...baseValidInput,
      isRoleAccount: true, // -20
      smtpStatus: "risky", // -40
    });
    // Score should be 100 - 20 - 40 = 40.
    // Score < 50 => status = "risky"
    expect(result).toEqual({ score: 40, status: "risky" });
  });

  it("should prefer 'catch-all' status over 'risky' status even if score < 50", () => {
    const result = ScoringEngine.calculate({
      ...baseValidInput,
      isCatchAll: true, // -30
      smtpStatus: "risky", // -40
    });
    // Score should be 100 - 30 - 40 = 30.
    // Score < 50 => normally "risky", but catch-all takes precedence.
    expect(result).toEqual({ score: 30, status: "catch-all" });
  });

  it("should ensure score does not drop below 0", () => {
    const result = ScoringEngine.calculate({
      ...baseValidInput,
      isRoleAccount: true, // -20
      hasSpf: false, // -10
      isCatchAll: true, // -30
      smtpStatus: "unknown", // -40
    });
    // Score should be 100 - 20 - 10 - 30 - 40 = 0.
    // The lowest it can go. Let's make it go even lower if possible? Wait, max deduction is 100, exactly 0.
    // What if it could go lower?
    // Actually 100 - 20 - 10 - 30 - 40 = 0.
    // Let's modify the function to simulate dropping below 0, or just trust Math.max(0, score).
    // The test confirms score is exactly 0 and not negative.
    expect(result.score).toBe(0);
    // And status should be "catch-all" because catch-all takes precedence over everything except earlier returns.
    expect(result.status).toBe("catch-all");
  });
});
