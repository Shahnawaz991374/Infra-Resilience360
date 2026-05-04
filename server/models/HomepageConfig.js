import mongoose from 'mongoose'

const footerLocaleSchema = new mongoose.Schema(
  {
    taglineBefore: { type: String, default: '' },
    taglineStrong: { type: String, default: '' },
    taglineAfter: { type: String, default: '' },
    versionLine: { type: String, default: '' },
  },
  { _id: false },
)

const footerSchema = new mongoose.Schema(
  {
    en: { type: footerLocaleSchema, default: undefined },
    ur: { type: footerLocaleSchema, default: undefined },
  },
  { _id: false },
)

const cardSchema = new mongoose.Schema(
  {
    id: { type: String, default: '' },
    title: { type: mongoose.Schema.Types.Mixed, default: '' },
    /** Card background (hex or CSS); mirrors app `customColor`. */
    color: { type: String, default: '' },
    icon: { type: String, default: '' },
    route: { type: String, default: '' },
    /** Optional per-card subtitle (falls back to i18n when empty). */
    subtitle: { type: mongoose.Schema.Types.Mixed, default: '' },
    /** Optional text color for card title + subtitle. */
    textColor: { type: String, default: '' },
    /** Per-card background image URL (S3 or path). */
    backgroundImage: { type: String, default: '' },
    /** 0–1 opacity applied to solid card background when `color` is set. */
    transparency: { type: Number, default: 1, min: 0, max: 1 },
    /** small | medium | large */
    size: { type: String, default: 'medium' },
    /** px (optional). */
    borderRadius: { type: Number, min: 0, max: 48 },
    /** When false, card uses flat styling (no elevation shadow). */
    shadow: { type: Boolean, default: true },
    fontFamily: { type: String, default: '' },
    fontSize: { type: String, default: '' },
    fontWeight: { type: String, default: '' },
    textAlign: { type: String, default: '' },
    lineHeight: { type: String, default: '' },
    letterSpacing: { type: String, default: '' },
    padding: { type: String, default: '' },
    margin: { type: String, default: '' },
    width: { type: String, default: '' },
    height: { type: String, default: '' },
    /** CSS border shorthand (e.g. frosted outline). */
    border: { type: String, default: '' },
    /** Full CSS background (gradient overlay, etc.). */
    backgroundGradient: { type: String, default: '' },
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
    /** home = hero/home grid only; global = all app sections unless overridden per page_config */
    backgroundScope: { type: String, enum: ['home', 'global'], default: 'home' },
    footer: { type: footerSchema, default: undefined },
    colors: {
      primary: { type: String, default: '' },
      secondary: { type: String, default: '' },
      text: { type: String, default: '' },
    },
    text: {
      title: { type: mongoose.Schema.Types.Mixed, default: '' },
      subtitle: { type: mongoose.Schema.Types.Mixed, default: '' },
    },
    cards: { type: [cardSchema], default: [] },
  },
  { timestamps: true, collection: 'homepage_config' },
)

export const HomepageConfig =
  mongoose.models.HomepageConfig || mongoose.model('HomepageConfig', homepageConfigSchema)
