const express = require("express");
const authRouter = require("./routes/authRoutes.js");
const userRouter = require("./routes/userRoutes.js");
const vocabRouter = require("./routes/vocabRoutes.js");
const topicRouter = require("./routes/topicRoutes.js");
const studyActivityRoutes = require("./routes/studyActivityRoutes.js");
const dictionaryRouter = require("./routes/dictionaryRoutes.js");
const dialogueProgressRouter = require("./routes/dialogueProgressRoutes.js");
const leaderboardRouter = require("./routes/leaderboardRoutes.js");
const feedbackRouter = require("./routes/feedbackRoutes.js");
const adminFeedbackRouter = require("./routes/adminFeedbackRoutes.js");
const speechRouter = require("./routes/speechRoutes.js");
const AppError = require("./utils/appError.js");
const globalErrorHandler = require("./controllers/errorController.js");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const mongoSanitize = require("express-mongo-sanitize");
const hpp = require("hpp");
const compression = require("compression");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const csrfProtection = require("./middleware/csrfProtection");
const { isMobileLoginRequest, isMobileSignupRequest } = require("./utils/mobileLoginRequest");
const { trustNginxProxy, useWebClientIp } = require("./utils/trustedProxy");
// test CI/CD deployment

const app = express();
app.set("trust proxy", trustNginxProxy);
const authLimiter = rateLimit({
	// Native login has its own durable limits and must not consume web quotas.
	skip: req => isMobileLoginRequest(req) || isMobileSignupRequest(req),
	max: process.env.NODE_ENV === "development" ? 100 : 30,
	windowMs: 60 * 60 * 1000,
});
const apiLimiter = rateLimit({
	max: process.env.NODE_ENV === "development" ? 1000 : 500, // Increase limit for local dev

	windowMs: 60 * 60 * 1000, // 1 hour
	message: "Too many requests, try again later.",
});
// Global Middleware
app.use(useWebClientIp); // Must run before every rate limiter.
app.use(helmet());
// Check all API mutations before CORS, body parsing or route side effects.
app.use("/api/v1", csrfProtection);
app.use(
	cors({
		origin: process.env.FRONTEND_URL?.replace(/\/+$/, ""),
		// origin: "http://localhost:3000",
		credentials: true,
	}),
);
app.use(cookieParser());

app.use(express.json());
app.use(compression());
app.use((req, res, next) => {
	if (req.body) mongoSanitize.sanitize(req.body);
	if (req.params) mongoSanitize.sanitize(req.params);
	next();
});

app.use(hpp());

app.get("/health", (req, res) => {
	res.status(200).json({
		status: "ok",
	});
});

//   Register these route
app.use("/api/v1/auth", authLimiter, authRouter); // 10 request/hour
app.use("/api/v1/users", apiLimiter, userRouter);
app.use("/api/v1/vocab", apiLimiter, vocabRouter);
app.use("/api/v1/topics", apiLimiter, topicRouter);
app.use("/api/v1/dictionary", apiLimiter, dictionaryRouter);
app.use("/api/v1/study-activities", studyActivityRoutes);
app.use("/api/v1/dialogue-progress", dialogueProgressRouter);
app.use("/api/v1/leaderboard", apiLimiter, leaderboardRouter);
app.use("/api/v1/feedback", feedbackRouter);
app.use("/api/v1/speech", speechRouter);
app.use("/api/v1/admin/feedback", apiLimiter, adminFeedbackRouter);
// Route doesn't exist
app.all("/*splat", (req, res, next) => {
	next(new AppError(`Can't find ${req.originalUrl} route ! `, 404));
});

app.use(globalErrorHandler);

module.exports = app;
