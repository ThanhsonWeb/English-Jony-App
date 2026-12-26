const mongoose = require("mongoose");
const validator = require("validator");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const { passwordFitsBcrypt, PASSWORD_TOO_LONG } = require("../utils/passwordPolicy");
const userSchema = new mongoose.Schema(
	{
		name: {
			type: String,
			trim: true,
			minLength: [3, "name must have at least 3 characters"],
			maxLength: [20, "maximum 20 characters"],
		},

		email: {
			type: String,
			required: [true, "user must have an email"],
			unique: true,
			lowercase: true,
			validate: [validator.isEmail, "please provide a valid email"],
		},

		password: {
			type: String,
			required: function () {
				return !this.googleId;
			},
			minLength: [8, "Password must be at least 8 characters"],
			validate: {
				validator: function (value) { return !this.isModified("password") || passwordFitsBcrypt(value); },
				message: PASSWORD_TOO_LONG,
			},
			select: false,
		},

		passwordConfirm: {
			type: String,
			required: function () {
				return !this.googleId;
			},
			validate: {
				validator: function (curValue) {
					return curValue === this.password;
				},
				message: "Passwords are not the same",
			},
		},

		role: {
			type: String,
			enum: ["user", "admin"],
			default: "user",
		},
		lifecycleState: {
			type: String,
			enum: ["active", "deleting"],
			default: "active",
			required: true,
			select: false,
		},
		// Updated by each guarded account write to serialize it with lifecycle changes.
		accountWriteFence: { type: Number, default: 0, select: false },
		// Prevent a blocked deleting account from monopolizing successive runner calls.
		deletionRunnerCycleAttempted: { type: Boolean, select: false },

		photo: {
			type: String,
			default: "",
		},
		avatar: {
			type: String,
			default: "",
		},
		avatarIntent: { type: mongoose.Schema.Types.ObjectId, ref: "AvatarUploadIntent", select: false },
		legacyAvatar: { type: String, select: false },
		theme: {
			type: String,
			enum: ["light", "cream", "dark", "black", "system"],
			default: "system",
		},
		language: {
			type: String,
			enum: ["vi", "en"],
			default: "vi",
		},

		totalXp: {
			type: Number,
			default: 0,
			min: 0,
			max: Number.MAX_SAFE_INTEGER,
			validate: {
				validator: Number.isSafeInteger,
				message: "totalXp must be a non-negative safe integer",
			},
		},

		// When the learner said they would like a paid Pro plan. No payment is involved.
		proInterestAt: { type: Date, select: false },
		// Pro lasts until this moment; no value or a past one means the free tier.
		proUntil: Date,

		passwordChangedAt: Date,
		passwordSessionVersion: String,
		passwordResetToken: String,
		passwordResetExpires: Date,
		googleId: String,
	},
	{
		timestamps: true,
	},
);

// Non-empty string Google subjects are unique; accounts without an ID stay outside the index.
userSchema.index({ googleId: 1 }, {
	unique: true,
	name: "google_id_unique_nonempty",
	partialFilterExpression: { googleId: { $type: "string", $gt: "" } },
});

// methods
userSchema.methods.correctPassword = async function (candidatePass, userPass) {
	if (typeof userPass !== "string" || !userPass) return false;
	return await bcrypt.compare(candidatePass, userPass);
};

userSchema.methods.changedPasswordAfter = function (
	jwtTimeStamp,
	tokenPasswordChangedAt,
	tokenPasswordSessionVersion,
) {
	// A random version also distinguishes overlapping saves at the same millisecond.
	if (this.passwordSessionVersion && tokenPasswordSessionVersion !== this.passwordSessionVersion) {
		return true;
	}
	if (this.passwordChangedAt) {
		const changedAt = this.passwordChangedAt.getTime();
		// New sessions carry the exact saved timestamp, avoiding JWT's second precision.
		if (tokenPasswordChangedAt !== undefined) {
			return tokenPasswordChangedAt !== changedAt;
		}
		// Legacy tokens cannot distinguish changes within their issuance second.
		return !Number.isFinite(jwtTimeStamp) || jwtTimeStamp <= Math.floor(changedAt / 1000);
	}

	return false;
};

userSchema.methods.createPasswordResetToken = function () {
	const resetToken = crypto.randomBytes(32).toString("hex");
	this.passwordResetToken = crypto
		.createHash("sha256")
		.update(resetToken)
		.digest("hex");
	this.passwordResetExpires = Date.now() + 20 * 60 * 1000; // 20 minutes
	return resetToken;
};

//  document middleware
userSchema.pre("save", async function () {
	if (!this.isModified("password")) return;
	// Hash passwords with bcryptjs.
	this.password = await bcrypt.hash(this.password, 12);
	if (!this.isNew) {
		this.passwordSessionVersion = crypto.randomBytes(16).toString("hex");
		this.passwordChangedAt = new Date(
			Math.max(Date.now(), (this.passwordChangedAt?.getTime() || 0) + 1),
		);
	}
	// Remove passwordConfirm before saving.
	this.passwordConfirm = undefined;
});

const User = mongoose.model("User", userSchema);

module.exports = User;
