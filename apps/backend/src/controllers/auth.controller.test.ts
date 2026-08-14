import { Request, Response } from "express";
import { register, login } from "./auth.controller";
import { User } from "@nfe/database";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { logger } from "@nfe/config";

const mockSave = jest.fn();

jest.mock("@nfe/database", () => {
  const MockUser = jest.fn().mockImplementation(() => ({
    save: mockSave,
  }));
  (MockUser as any).findOne = jest.fn();
  return { User: MockUser };
});

jest.mock("bcryptjs", () => ({
  genSalt: jest.fn(),
  hash: jest.fn(),
  compare: jest.fn(),
}));

jest.mock("jsonwebtoken", () => ({
  sign: jest.fn(),
}));

jest.mock("@nfe/config", () => ({
  logger: {
    error: jest.fn(),
    info: jest.fn(),
  },
}));

describe("Auth Controller", () => {
  let mockReq: Partial<Request>;
  let mockRes: Partial<Response>;

  beforeEach(() => {
    mockReq = {
      body: {
        email: "test@example.com",
        password: "password123",
        name: "Test User",
      },
    };
    mockRes = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
    jest.clearAllMocks();
  });

  describe("register", () => {
    it("should successfully register a new user", async () => {
      (User.findOne as jest.Mock).mockResolvedValue(null);
      (bcrypt.genSalt as jest.Mock).mockResolvedValue("salt");
      (bcrypt.hash as jest.Mock).mockResolvedValue("hashedPassword");
      mockSave.mockResolvedValue(true);

      await register(mockReq as Request, mockRes as Response);

      expect(User.findOne).toHaveBeenCalledWith({ email: "test@example.com" });
      expect(User).toHaveBeenCalledWith({
        email: "test@example.com",
        passwordHash: "hashedPassword",
        name: "Test User",
      });
      expect(mockSave).toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(201);
      expect(mockRes.json).toHaveBeenCalledWith({
        message: "User created successfully",
      });
    });

    it("should return 400 if user already exists", async () => {
      (User.findOne as jest.Mock).mockResolvedValue({ _id: "123", email: "test@example.com" });

      await register(mockReq as Request, mockRes as Response);

      expect(User.findOne).toHaveBeenCalledWith({ email: "test@example.com" });
      expect(mockSave).not.toHaveBeenCalled();
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        message: "User already exists",
      });
    });

    it("should return 500 if an error occurs during registration (missing error test)", async () => {
      const error = new Error("Database error");
      (User.findOne as jest.Mock).mockRejectedValue(error);

      await register(mockReq as Request, mockRes as Response);

      expect(logger.error).toHaveBeenCalledWith(
        { err: error },
        "Error in register"
      );
      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        message: "Internal Server Error",
      });
    });
  });

  describe("login", () => {
    it("should successfully login a user", async () => {
      const mockUser = {
        _id: "user123",
        email: "test@example.com",
        name: "Test User",
        role: "user",
        passwordHash: "hashedPassword",
      };
      (User.findOne as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      (jwt.sign as jest.Mock).mockReturnValue("mockToken");

      await login(mockReq as Request, mockRes as Response);

      expect(User.findOne).toHaveBeenCalledWith({ email: "test@example.com" });
      expect(bcrypt.compare).toHaveBeenCalledWith("password123", "hashedPassword");
      expect(jwt.sign).toHaveBeenCalledWith(
        { userId: "user123", role: "user" },
        expect.any(String),
        { expiresIn: "1h" }
      );
      expect(mockRes.json).toHaveBeenCalledWith({
        token: "mockToken",
        user: {
          id: "user123",
          email: "test@example.com",
          name: "Test User",
          role: "user",
        },
      });
    });

    it("should return 400 if user does not exist", async () => {
      (User.findOne as jest.Mock).mockResolvedValue(null);

      await login(mockReq as Request, mockRes as Response);

      expect(User.findOne).toHaveBeenCalledWith({ email: "test@example.com" });
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        message: "Invalid credentials",
      });
    });

    it("should return 400 if password does not match", async () => {
      const mockUser = {
        _id: "user123",
        email: "test@example.com",
        passwordHash: "hashedPassword",
      };
      (User.findOne as jest.Mock).mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      await login(mockReq as Request, mockRes as Response);

      expect(User.findOne).toHaveBeenCalledWith({ email: "test@example.com" });
      expect(bcrypt.compare).toHaveBeenCalledWith("password123", "hashedPassword");
      expect(mockRes.status).toHaveBeenCalledWith(400);
      expect(mockRes.json).toHaveBeenCalledWith({
        message: "Invalid credentials",
      });
    });

    it("should return 500 if an error occurs during login", async () => {
      const error = new Error("Database error");
      (User.findOne as jest.Mock).mockRejectedValue(error);

      await login(mockReq as Request, mockRes as Response);

      expect(logger.error).toHaveBeenCalledWith(
        { err: error },
        "Error in login"
      );
      expect(mockRes.status).toHaveBeenCalledWith(500);
      expect(mockRes.json).toHaveBeenCalledWith({
        message: "Internal Server Error",
      });
    });
  });
});
