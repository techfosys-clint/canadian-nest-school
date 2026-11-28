import mongoose, { Schema, Document } from 'mongoose'

/**
 * Login tokens that were logged out before they expired. Stored as a
 * SHA-256 hash (never the token itself). MongoDB removes each entry
 * automatically once the token would have expired anyway.
 */
export interface IRevokedToken extends Document {
  tokenHash: string
  expiresAt: Date
}

const RevokedTokenSchema = new Schema<IRevokedToken>(
  {
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true, expires: 0 },
  },
  { collection: 'revoked_tokens', timestamps: true },
)

export const RevokedToken: mongoose.Model<IRevokedToken> =
  (mongoose.models.RevokedToken as mongoose.Model<IRevokedToken> | undefined) ||
  mongoose.model<IRevokedToken>('RevokedToken', RevokedTokenSchema)
