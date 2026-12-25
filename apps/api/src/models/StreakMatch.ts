import { model, Schema } from 'mongoose'

const streakMatchSchema = new Schema(
  {
    authorUid: {
      type: String,
      required: true,
      immutable: true,
    },

    clientRequestId: {
      type: String,
      required: true,
      unique: true,
    },

    opponent: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },

    goalsFor: {
      type: Number,
      required: true,
      min: 0,
      max: 30,
    },

    goalsAgainst: {
      type: Number,
      required: true,
      min: 0,
      max: 30,
    },

    position: {
      type: Number,
      required: true,
      min: 1,
      max: 20,
    },

    leagueSize: {
      type: Number,
      required: true,
      default: 20,
    },

    fanReaction: {
      type: String,
      required: true,
      trim: true,
      maxlength: 280,
    },

    playedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

streakMatchSchema.index({
  playedAt: -1,
  _id: -1,
})

export const StreakMatch = model(
  'StreakMatch',
  streakMatchSchema,
)
