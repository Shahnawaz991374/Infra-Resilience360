import mongoose from 'mongoose'

const disasterDashboardPageSchema = new mongoose.Schema(
  {
    section: { type: String, default: 'disasterdashboard', index: true },
    pageId: { type: String, required: true, unique: true, index: true },
    /** Route slug used by `/disaster/:id` (e.g. flood, earthquake, portal). */
    hazardId: { type: String, required: true, index: true },
    title: { type: String, default: '' },
    order: { type: Number, default: 0 },
    /**
     * Mixed CMS payload: `guidance`, `guidanceMedia`, optional `media` ({ video, audio, image }),
     * backgrounds, timeline, etc. `media` mirrors strip URLs; keep both for backward compatibility.
     */
    content: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    styles: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
  },
  { timestamps: true },
)

disasterDashboardPageSchema.index({ section: 1, order: 1 })

export const DisasterDashboardPage =
  mongoose.models.DisasterDashboardPage ||
  mongoose.model('DisasterDashboardPage', disasterDashboardPageSchema)
