const mongoose = require('mongoose');
const argon2 = require('argon2');
const bcrypt = require('bcryptjs');

const passwordHashOptions = {
  type: argon2.argon2id,
  memoryCost: 19 * 1024,
  timeCost: 2,
  parallelism: 1,
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [60, 'Name cannot exceed 60 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Invalid email address'],
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    avatar: {
      type: String,
      default: '',
    },
    joinedWorkspaces: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Workspace',
      },
    ],
    lastLogin: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await argon2.hash(this.password, passwordHashOptions);
});

userSchema.methods.comparePassword = async function (candidate) {
  if (typeof candidate !== 'string') return false;
  if (this.password.startsWith('$argon2id$')) {
    return argon2.verify(this.password, candidate);
  }
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.upgradePasswordHash = async function (candidate) {
  const previousHash = this.password;
  // At bcrypt's 72-byte boundary, the original password may have been truncated.
  if (!previousHash.startsWith('$2') || Buffer.byteLength(candidate) >= 72) return;

  const password = await argon2.hash(candidate, passwordHashOptions);
  await this.constructor.updateOne({ _id: this._id, password: previousHash }, { $set: { password } });
};

userSchema.methods.toJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
