import { Request, Response } from "express";
import { login } from "../auth.controller";
import { User } from "@nfe/database";
import { logger } from "@nfe/config";

jest.mock("@nfe/database", () => ({
  User: {
    findOne: jest.fn(),
  },
}));

jest.mock("@nfe/config", () => ({
  logger: {
    error: jest.fn(),
  },
}));

describe("Auth Controller - login", () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;
  let jsonMock: jest.Mock;
  let statusMock: jest.Mock;

  beforeEach(() => {
    jsonMock = jest.fn();
    statusMock = jest.fn().mockReturnValue({ json: jsonMock });

    mockReq = {
      body: {
        email: "test@example.com",
        password: "password123",
      },
    };

    mockRes = {
      status: statusMock,
      json: jsonMock,
    };

    jest.clearAllMocks();
  });

  it("should return 500 when User.findOne throws an error", async () => {
    const error = new Error("Database connection error");
    (User.findOne as jest.Mock).mockRejectedValue(error);

    await login(mockReq as Request, mockRes as Response);

    expect(User.findOne).toHaveBeenCalledWith({ email: "test@example.com" });
    expect(logger.error).toHaveBeenCalledWith({ err: error }, "Error in login");
    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith({ message: "Internal Server Error" });
  });
});
