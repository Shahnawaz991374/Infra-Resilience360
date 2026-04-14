/**
 * Urdu-only retrofit PDF: HTML + native text shaping + html2canvas → jsPDF.
 * English path stays on vector jsPDF in FinalReport.tsx.
 */
import { jsPDF } from "jspdf"
import html2canvas from "html2canvas"
import type { RetrofitStrings } from "../../i18n/retrofitStrings"
import type { CostEstimate, ManualAnnotationSummary } from "../context/AppContext"
import {
  ensureUrduPdfFont,
  ensureUrduWebFontLoaded,
  getNotoNastaliqUrduFontUrl,
  pdfTx,
} from "@resilience/urdu-pdf-support"

export type UrduRetrofitReportPdfInput = {
  r: RetrofitStrings
  location: string
  dateLocale: string
  rows: Array<{ elementType: string; severity: string; cost: number }>
  total: number
  minEstimate: number
  maxEstimate: number
  activeEstimate: CostEstimate | null
  manualAnnotation: ManualAnnotationSummary | null
  imagePreview: string | null
  annotatedImageDataUrl: string | null
  formatSeverityLabel: (raw: string) => string
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

function buildReportHtml(input: UrduRetrofitReportPdfInput): HTMLElement {
  const {
    r,
    location,
    dateLocale,
    rows,
    total,
    minEstimate,
    maxEstimate,
    activeEstimate,
    manualAnnotation,
    imagePreview,
    annotatedImageDataUrl,
    formatSeverityLabel,
  } = input

  const reportDate = new Date().toLocaleDateString(dateLocale, {
    year: "numeric",
    month: "long",
    day: "numeric",
  })
  const metaStr = r.report_pdfGenerated.replace("{date}", reportDate).replace("{location}", location)

  const boxLines: string[] = [
    r.report_pdfMostLikely.replace("{amount}", total.toLocaleString()),
    r.report_pdfCostRange
      .replace("{min}", minEstimate.toLocaleString())
      .replace("{max}", maxEstimate.toLocaleString()),
    r.report_pdfDefectsConf
      .replace("{n}", String(rows.length))
      .replace("{c}", String(activeEstimate?.confidence ?? "N/A")),
    r.report_pdfDuration.replace("{w}", String(activeEstimate?.estimatedDurationWeeks ?? "N/A")),
  ]
  if (manualAnnotation) {
    boxLines.push(
      r.report_pdfDamageRisk
        .replace("{d}", manualAnnotation.damagePercent.toFixed(1))
        .replace("{r}", String(manualAnnotation.weightedRiskScore)),
    )
  }

  const legendData = [
    { color: "#EF4444", severity: r.report_legend_sev, desc: r.report_legend_sevDesc, action: r.report_legend_sevAction },
    { color: "#C4A484", severity: r.report_legend_mod, desc: r.report_legend_modDesc, action: r.report_legend_modAction },
    { color: "#FACC15", severity: r.report_legend_low, desc: r.report_legend_lowDesc, action: r.report_legend_lowAction },
    { color: "#3B82F6", severity: r.report_legend_vlow, desc: r.report_legend_vlowDesc, action: r.report_legend_vlowAction },
  ]

  const fontUrl = getNotoNastaliqUrduFontUrl()
  const wrap = document.createElement("div")
  wrap.setAttribute("dir", "rtl")
  wrap.style.cssText = [
    "box-sizing:border-box",
    "width:794px",
    "padding:32px 48px",
    "background:#ffffff",
    "color:#111827",
    `font-family:"NotoNastaliqUrdu","Noto Nastaliq Urdu",serif`,
    "font-size:15px",
    "line-height:1.75",
    "text-align:right",
  ].join(";")

  wrap.innerHTML = `
<style>
@font-face {
  font-family: 'NotoNastaliqUrdu';
  src: url('${fontUrl}') format('truetype');
  font-weight: normal;
  font-style: normal;
  font-display: block;
}
.ur-pdf-h1 { font-size: 26px; font-weight: 700; margin: 0 0 8px 0; }
.ur-pdf-meta { font-size: 13px; opacity: 0.95; line-height: 1.6; }
.ur-pdf-h2 { font-size: 17px; font-weight: 700; margin: 22px 0 10px 0; color: #111827; }
.ur-pdf-box { background: #f0f5ff; padding: 14px 16px; border-radius: 6px; margin-bottom: 8px; }
.ur-pdf-box p { margin: 0 0 8px 0; }
.ur-pdf-box p:last-child { margin-bottom: 0; }
.ur-table-wrap { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
.ur-th { background: #2563eb; color: #fff; padding: 8px 6px; font-weight: 700; }
.ur-td { padding: 8px 6px; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
.ur-tr-alt { background: #f5f5f5; }
.ur-total-row { background: #2563eb; color: #fff; font-weight: 700; }
.ur-img-cap { font-size: 13px; font-weight: 600; margin-bottom: 6px; }
.ur-img-row { display: flex; flex-direction: row; gap: 12px; justify-content: space-between; margin-top: 12px; }
.ur-img-col { flex: 1; min-width: 0; }
.ur-img-col img { width: 100%; height: auto; border-radius: 4px; display: block; }
.ur-legend th, .ur-legend td { font-size: 12px; padding: 8px 6px; vertical-align: top; }
.ur-annot { background: #fff8f0; padding: 12px 14px; border-radius: 6px; margin-top: 10px; }
.ur-annot p { margin: 0 0 6px 0; font-size: 13px; }
</style>
<div style="background:#2563eb;color:#fff;padding:22px 24px;margin:-32px -48px 24px -48px;">
  <div class="ur-pdf-h1">${escapeHtml(r.report_pdfTitle)}</div>
  <div class="ur-pdf-meta">${escapeHtml(metaStr)}</div>
</div>

<div class="ur-pdf-h2">${escapeHtml(r.report_pdfExecSummary)}</div>
<div class="ur-pdf-box">
  ${boxLines.map((line) => `<p>${escapeHtml(line)}</p>`).join("")}
</div>

<div class="ur-pdf-h2">${escapeHtml(r.report_pdfCostBreakdown)}</div>
<table class="ur-table-wrap" dir="rtl">
  <thead>
    <tr>
      <th class="ur-th" style="width:40%">${escapeHtml(r.report_pdfThElement)}</th>
      <th class="ur-th" style="width:28%">${escapeHtml(r.report_pdfThSeverity)}</th>
      <th class="ur-th" style="width:32%">${escapeHtml(r.report_pdfThEstCost)}</th>
    </tr>
  </thead>
  <tbody>
    ${rows
      .map((row, index) => {
        const el = escapeHtml(row.elementType)
        const sev = escapeHtml(formatSeverityLabel(row.severity))
        const amt = `PKR ${row.cost.toLocaleString()}`
        const alt = index % 2 === 0 ? " ur-tr-alt" : ""
        return `<tr class="${alt}"><td class="ur-td">${el}</td><td class="ur-td">${sev}</td><td class="ur-td" style="white-space:nowrap">${escapeHtml(amt)}</td></tr>`
      })
      .join("")}
    <tr class="ur-total-row">
      <td class="ur-td" colspan="2" style="border:none">${escapeHtml(r.report_pdfTotalCost)}</td>
      <td class="ur-td" style="border:none;white-space:nowrap">PKR ${escapeHtml(total.toLocaleString())}</td>
    </tr>
  </tbody>
</table>
${
  imagePreview || annotatedImageDataUrl
    ? `
<div style="margin-top:28px;page-break-inside:avoid">
  <div class="ur-pdf-h2" style="font-size:19px">${escapeHtml(r.report_pdfDamageViz)}</div>
  <div class="ur-img-row">
    ${
      imagePreview
        ? `<div class="ur-img-col"><div class="ur-img-cap">${escapeHtml(r.report_pdfOriginal)}</div><img crossorigin="anonymous" alt="" src="${escapeHtml(imagePreview)}" /></div>`
        : ""
    }
    ${
      annotatedImageDataUrl
        ? `<div class="ur-img-col"><div class="ur-img-cap">${escapeHtml(r.report_pdfDamageMap)}</div><img crossorigin="anonymous" alt="" src="${escapeHtml(annotatedImageDataUrl)}" /></div>`
        : ""
    }
  </div>

  <div class="ur-pdf-h2" style="margin-top:20px">${escapeHtml(r.report_pdfLegendTitle)}</div>
  <table class="ur-table-wrap ur-legend" dir="rtl" style="margin-top:6px">
    <thead>
      <tr style="background:#2563eb;color:#fff">
        <th class="ur-th" style="width:15%">${escapeHtml(r.report_pdfThColor)}</th>
        <th class="ur-th" style="width:18%">${escapeHtml(r.report_pdfThSeverity)}</th>
        <th class="ur-th" style="width:35%">${escapeHtml(r.report_pdfThDesc)}</th>
        <th class="ur-th" style="width:32%">${escapeHtml(r.report_pdfThRetrofitAction)}</th>
      </tr>
    </thead>
    <tbody>
      ${legendData
        .map(
          (item, index) => `
      <tr class="${index % 2 === 0 ? "ur-tr-alt" : ""}">
        <td class="ur-td" style="text-align:center"><span style="display:inline-block;width:18px;height:12px;border-radius:2px;background:${item.color}"></span></td>
        <td class="ur-td">${escapeHtml(item.severity)}</td>
        <td class="ur-td">${escapeHtml(item.desc)}</td>
        <td class="ur-td">${escapeHtml(item.action)}</td>
      </tr>`,
        )
        .join("")}
    </tbody>
  </table>

  ${
    manualAnnotation
      ? `
  <div class="ur-pdf-h2">${escapeHtml(r.report_pdfAnnotSummary)}</div>
  <div class="ur-annot">
    <p>${escapeHtml(r.report_pdfBulletDamage.replace("{p}", manualAnnotation.damagePercent.toFixed(1)))}</p>
    <p>${escapeHtml(r.report_pdfBulletHigh.replace("{p}", manualAnnotation.severePercent.toFixed(1)))}</p>
    <p>${escapeHtml(r.report_pdfBulletRisk.replace("{s}", String(manualAnnotation.weightedRiskScore)))}</p>
    <p>${escapeHtml(`• ${r.report_pdfReplaceRecommended} ${manualAnnotation.replacementRecommended ? r.report_pdfReplaceYes : r.report_pdfReplaceNo}`)}</p>
    <p>${escapeHtml(`• ${r.report_pdfInvestigationRequired} ${manualAnnotation.investigationRequired ? r.report_pdfInvYes : r.report_pdfInvNo}`)}</p>
  </div>`
      : ""
  }
</div>`
    : ""
}
`

  return wrap
}

function addRasterToPdf(pdf: jsPDF, sourceCanvas: HTMLCanvasElement): void {
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 15
  const pdfWidth = pageWidth - 2 * margin
  const pageInnerHeight = pageHeight - 2 * margin

  const scaledHeight = (sourceCanvas.height * pdfWidth) / sourceCanvas.width
  let remainingHeight = scaledHeight
  let sourceY = 0

  while (remainingHeight > 0.5) {
    const sliceHeight = Math.min(remainingHeight, pageInnerHeight)
    const sourceSliceHeight = (sliceHeight / scaledHeight) * sourceCanvas.height

    const sliceCanvas = document.createElement("canvas")
    sliceCanvas.width = sourceCanvas.width
    sliceCanvas.height = Math.max(1, Math.ceil(sourceSliceHeight))
    const ctx = sliceCanvas.getContext("2d")
    if (!ctx) break
    ctx.fillStyle = "#ffffff"
    ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height)
    ctx.drawImage(
      sourceCanvas,
      0,
      sourceY,
      sourceCanvas.width,
      sourceSliceHeight,
      0,
      0,
      sourceCanvas.width,
      sourceSliceHeight,
    )

    const imgData = sliceCanvas.toDataURL("image/jpeg", 0.92)
    pdf.addImage(imgData, "JPEG", margin, margin, pdfWidth, sliceHeight)

    remainingHeight -= sliceHeight
    sourceY += sourceSliceHeight
    if (remainingHeight > 0.5) {
      pdf.addPage()
    }
  }
}

async function drawFooters(pdf: jsPDF, r: RetrofitStrings): Promise<void> {
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 15
  const totalPages = pdf.internal.pages.length - 1

  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i)
    await ensureUrduPdfFont(pdf)
    pdf.setFontSize(8)
    pdf.setTextColor(150, 150, 150)
    pdf.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12)
    pdf.text(
      pdfTx(true, r.report_pdfPageOf.replace("{i}", String(i)).replace("{n}", String(totalPages))),
      pageWidth / 2,
      pageHeight - 8,
      { align: "center" },
    )
    pdf.text(pdfTx(true, r.report_pdfFooter), pageWidth - margin, pageHeight - 8, { align: "right" })
  }
}

export async function downloadUrduRetrofitReportPdf(input: UrduRetrofitReportPdfInput): Promise<void> {
  await ensureUrduWebFontLoaded()

  const host = document.createElement("div")
  host.style.cssText =
    "position:fixed;left:-10000px;top:0;z-index:-1;pointer-events:none;overflow:visible"
  const el = buildReportHtml(input)
  host.appendChild(el)
  document.body.appendChild(host)

  try {
    await document.fonts.load(`18px "NotoNastaliqUrdu"`)

    const canvas = await html2canvas(el, {
      scale: 2,
      useCORS: true,
      allowTaint: true,
      backgroundColor: "#ffffff",
      logging: false,
      width: el.scrollWidth,
      height: el.scrollHeight,
      windowWidth: el.scrollWidth,
      windowHeight: el.scrollHeight,
    })

    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" })
    addRasterToPdf(pdf, canvas)
    await drawFooters(pdf, input.r)

    pdf.save(`retrofit-report-${Date.now()}.pdf`)
  } finally {
    host.remove()
  }
}
