import { logger } from "@nfe/config";

export class DisposableDetector {
  private static DISPOSABLE_DOMAINS: Set<string> | null = null;
  private static readonly FALLBACK_DOMAINS = new Set([
    "mailinator.com",
    "10minutemail.com",
    "tempmail.com",
    "guerrillamail.com",
  ]);

  private static readonly ROLE_ACCOUNTS = new Set([
    "admin",
    "support",
    "info",
    "sales",
    "billing",
    "contact",
    "webmaster",
  ]);

  private static async loadDomains(): Promise<Set<string>> {
    if (this.DISPOSABLE_DOMAINS) {
      return this.DISPOSABLE_DOMAINS;
    }

    try {
      const response = await fetch(
        "https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/master/disposable_email_blocklist.conf"
      );
      if (!response.ok) {
        throw new Error(`Failed to fetch domains: ${response.statusText}`);
      }

      const text = await response.text();
      const domains = text
        .split("\n")
        .map((domain) => domain.trim().toLowerCase())
        .filter((domain) => domain.length > 0 && !domain.startsWith("//"));

      this.DISPOSABLE_DOMAINS = new Set(domains);
      logger.info(`Loaded ${domains.length} disposable domains`);
      return this.DISPOSABLE_DOMAINS;
    } catch (error) {
      logger.error({ err: error }, "Failed to fetch disposable domains, using fallback");
      this.DISPOSABLE_DOMAINS = this.FALLBACK_DOMAINS;
      return this.DISPOSABLE_DOMAINS;
    }
  }

  public static async check(email: string): Promise<{
    isDisposable: boolean;
    isRoleAccount: boolean;
  }> {
    const [local, domain] = email.toLowerCase().split("@");
    const domains = await this.loadDomains();

    return {
      isDisposable: domains.has(domain),
      isRoleAccount: this.ROLE_ACCOUNTS.has(local),
    };
  }
}
