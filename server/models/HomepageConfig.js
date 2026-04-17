import mongoose from 'mongoose'

const cardSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    color: { type: String, default: '' },
    icon: { type: String, default: '' },
    route: { type: String, default: '' },
    enabled: { type: Boolean, default: true },
  },
  { _id: false },
)

const homepageConfigSchema = new mongoose.Schema(
  {
    docKey: { type: String, default: 'singleton', unique: true, index: true },
    type: { type: String, default: 'homepage_config' },
    backgroundImage: { type: String, default: '' },
    backgroundVideo: { type: String, default: '' },
    isVideoEnabled: { type: Boolean, default: false },
    colors: {
      primary: { type: String, default: '' },
      secondary: { type: String, default: '' },
      text: { type: String, default: '' },
    },
    text: {
      title: { type: String, default: '' },
      subtitle: { type: String, default: '' },
    },
    cards: { type: [cardSchema], default: [] },
  },
  { timestamps: true, collection: 'homepage_config' },
)

export const HomepageConfig =
  mongoose.models.HomepageConfig || mongoose.model('HomepageConfig', homepageConfigSchema)
