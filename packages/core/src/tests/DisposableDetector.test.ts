import { DisposableDetector } from "../providers/verification/DisposableDetector";

describe("DisposableDetector", () => {
  it("should detect disposable domains", async () => {
    const result = await DisposableDetector.check("user@mailinator.com");
    expect(result.isDisposable).toBe(true);
  });

  it("should detect role accounts", async () => {
    const result = await DisposableDetector.check("admin@example.com");
    expect(result.isRoleAccount).toBe(true);
  });

  it("should pass normal emails", async () => {
    const result = await DisposableDetector.check("john.doe@gmail.com");
    expect(result.isDisposable).toBe(false);
    expect(result.isRoleAccount).toBe(false);
  });
});
