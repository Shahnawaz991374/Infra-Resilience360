import mongoose from 'mongoose'

const pageContentSchema = new mongoose.Schema(
  {
    texts: { type: [mongoose.Schema.Types.Mixed], default: [] },
    images: { type: mongoose.Schema.Types.Mixed, default: {} },
    videos: { type: mongoose.Schema.Types.Mixed, default: {} },
    audios: { type: mongoose.Schema.Types.Mixed, default: {} },
    icons: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false },
)

const pageSchema = new mongoose.Schema(
  {
    pageId: { type: String, required: true },
    order: { type: Number, default: 0 },
    content: { type: pageContentSchema, default: () => ({}) },
    styles: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false },
)

const retrofitCmsSchema = new mongoose.Schema(
  {
    docKey: { type: String, default: 'singleton', unique: true, index: true },
    type: { type: String, default: 'retrofit_cms' },
    section: { type: String, default: 'retrofit' },
    pages: { type: [pageSchema], default: [] },
    textOverrides: {
      en: { type: mongoose.Schema.Types.Mixed, default: {} },
      ur: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    globalStyles: {
      backgroundColor: { type: String, default: '' },
      backgroundImage: { type: String, default: '' },
      backgroundVideo: { type: String, default: '' },
      isVideoEnabled: { type: Boolean, default: false },
      textColor: { type: String, default: '' },
      transparency: { type: Number, default: 1, min: 0, max: 1 },
    },
  },
  { timestamps: true, collection: 'retrofit_cms_config' },
)

export const RetrofitCmsConfig =
  mongoose.models.RetrofitCmsConfig || mongoose.model('RetrofitCmsConfig', retrofitCmsSchema)
