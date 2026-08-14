import { Router } from "express";
import { register, login } from "../controllers/auth.controller";
import { apiRateLimiter } from "../middlewares/rateLimiter";

const router: Router = Router();

router.use(apiRateLimiter);

router.post("/register", register);
router.post("/login", login);

export default router;
