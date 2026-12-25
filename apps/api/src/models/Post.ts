import { model, Schema } from 'mongoose'

const postSchema = new Schema(
  {
    authorUid: {
      type: String,
      required: true,
      immutable: true,
    },

    username: {
      type: String,
      required: true,
      trim: true,
    },

    clientRequestId: {
      type: String,
      immutable: true,
    },

    caption: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    mediaUrl: {
      type: String,
      required: true,
    },

    mediaPublicId: {
      type: String,
      required: true,
      unique: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
)

postSchema.index({ createdAt: -1, _id: -1 })

export const Post = model('Post', postSchema)