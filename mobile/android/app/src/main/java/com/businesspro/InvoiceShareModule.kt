package com.businesspro

import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.pdf.PdfDocument
import android.text.TextPaint
import android.text.TextUtils
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream

class InvoiceShareModule(private val reactContext: ReactApplicationContext) :
  ReactContextBaseJavaModule(reactContext) {

  override fun getName(): String = "InvoiceShareModule"

  @ReactMethod
  fun shareBillImage(payloadJson: String, preferWhatsApp: Boolean, promise: Promise) {
    try {
      val payload = JSONObject(payloadJson)
      val bitmap = renderBillBitmap(payload)

      val dir = File(reactContext.cacheDir, "invoices").apply { mkdirs() }
      val safeBillNo = payload.optString("invoiceNumber", "BILL")
        .replace(Regex("[^A-Za-z0-9_-]"), "_")
      val outFile = File(dir, "Bill_$safeBillNo.png")
      FileOutputStream(outFile).use { fos ->
        bitmap.compress(Bitmap.CompressFormat.PNG, 95, fos)
      }
      bitmap.recycle()

      val uri = FileProvider.getUriForFile(
        reactContext,
        "${reactContext.packageName}.fileprovider",
        outFile,
      )

      val customerName = payload.optString("customerName", "Customer")
      val grandTotal = payload.optString("grandTotalFormatted", "")
      val shareMessage = "Bill ${payload.optString("invoiceNumber", "")} - $customerName ($grandTotal)"

      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "image/png"
        putExtra(Intent.EXTRA_STREAM, uri)
        putExtra(Intent.EXTRA_TEXT, shareMessage)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }

      if (preferWhatsApp) {
        val wpPkg = findInstalledWhatsApp()
        if (wpPkg != null) {
          intent.setPackage(wpPkg)
        }
      }

      val activity = reactContext.currentActivity
      if (activity != null) {
        val launchIntent = if (intent.`package` != null) {
          intent
        } else {
          Intent.createChooser(intent, "Share Invoice Bill")
        }
        activity.startActivity(launchIntent)
      } else {
        val chooser = Intent.createChooser(intent, "Share Invoice Bill").apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(chooser)
      }

      promise.resolve(outFile.absolutePath)
    } catch (e: Exception) {
      promise.reject("SHARE_IMAGE_ERROR", e.message ?: "Failed to generate bill image", e)
    }
  }

  @ReactMethod
  fun shareBillPdf(payloadJson: String, promise: Promise) {
    try {
      val payload = JSONObject(payloadJson)
      val bitmap = renderBillBitmap(payload)

      val pdf = PdfDocument()
      val pageWidth = 595
      val pageHeight = 842
      val pageInfo = PdfDocument.PageInfo.Builder(pageWidth, pageHeight, 1).create()
      val page = pdf.startPage(pageInfo)

      val destRect = android.graphics.Rect(0, 0, pageWidth, pageHeight)
      page.canvas.drawBitmap(bitmap, null, destRect, Paint(Paint.FILTER_BITMAP_FLAG))
      bitmap.recycle()
      pdf.finishPage(page)

      val dir = File(reactContext.cacheDir, "invoices").apply { mkdirs() }
      val safeBillNo = payload.optString("invoiceNumber", "BILL")
        .replace(Regex("[^A-Za-z0-9_-]"), "_")
      val outFile = File(dir, "Bill_$safeBillNo.pdf")
      FileOutputStream(outFile).use { fos ->
        pdf.writeTo(fos)
      }
      pdf.close()

      val uri = FileProvider.getUriForFile(
        reactContext,
        "${reactContext.packageName}.fileprovider",
        outFile,
      )

      val intent = Intent(Intent.ACTION_SEND).apply {
        type = "application/pdf"
        putExtra(Intent.EXTRA_STREAM, uri)
        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
      }

      val activity = reactContext.currentActivity
      if (activity != null) {
        activity.startActivity(Intent.createChooser(intent, "Share Invoice PDF"))
      } else {
        val chooser = Intent.createChooser(intent, "Share Invoice PDF").apply {
          addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(chooser)
      }

      promise.resolve(outFile.absolutePath)
    } catch (e: Exception) {
      promise.reject("SHARE_PDF_ERROR", e.message ?: "Failed to generate bill PDF", e)
    }
  }

  private fun findInstalledWhatsApp(): String? {
    val pm = reactContext.packageManager
    for (pkg in listOf("com.whatsapp", "com.whatsapp.w4b")) {
      try {
        pm.getPackageInfo(pkg, PackageManager.GET_ACTIVITIES)
        return pkg
      } catch (_: Exception) {
      }
    }
    return null
  }

  private fun renderBillBitmap(payload: JSONObject): Bitmap {
    val width = 1240
    val height = 1754
    val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
    bitmap.eraseColor(Color.WHITE)

    val canvas = Canvas(bitmap)
    drawCrispDigitalBill(canvas, width.toFloat(), height.toFloat(), payload)
    return bitmap
  }

  private fun drawCrispDigitalBill(
    canvas: Canvas,
    w: Float,
    h: Float,
    payload: JSONObject,
  ) {
    val royalBlue = Color.parseColor("#0B4EA2")
    val navy = Color.parseColor("#0F2D6B")
    val inkBlue = Color.parseColor("#0D2B7A")
    val crimson = Color.parseColor("#D91E18")
    val skyBlue = Color.parseColor("#2B8BE6")
    val softIce = Color.parseColor("#EEF4FC")
    val ruleBlue = Color.parseColor("#6B8CC7")
    val slate = Color.parseColor("#1E293B")
    val muted = Color.parseColor("#475569")
    val dangerRed = Color.parseColor("#B42318")
    val dangerBg = Color.parseColor("#FEF2F2")
    val paidBg = Color.parseColor("#ECFDF3")
    val paidGreen = Color.parseColor("#027A48")

    val padX = 56f
    val contentW = w - padX * 2f

    // 1. Header: Brand Name & Phone Box
    val businessName = payload.optString("businessName", "N.K TECHNOLOGIES").trim()
    val ownerName = payload.optString("ownerName", "Nikunj Koshti").trim()
    val businessMobile = payload.optString("businessMobile", "63519 62294 / 84011 89346")
    val tagline = payload.optString("tagline", "Cartridge Refilling, Printer Sales & Service")
    val address = payload.optString(
      "businessAddress",
      "116 Shayona Arcade opp. Dinesh chamber, Nr. Shyam Shikhar, Bapunagar, Ahmedabad - 380024",
    )

    val titleBluePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = royalBlue
      textSize = 58f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val titleRedPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = crimson
      textSize = 58f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }

    val upperName = businessName.uppercase()
    if (upperName.startsWith("N.K ")) {
      val rest = upperName.removePrefix("N.K ").trim()
      val prefixWidth = titleBluePaint.measureText("N.K ")
      canvas.drawText("N.K ", padX, 114f, titleBluePaint)
      canvas.drawText(rest, padX + prefixWidth, 114f, titleRedPaint)
    } else {
      canvas.drawText(upperName, padX, 114f, titleBluePaint)
    }

    if (ownerName.isNotBlank()) {
      val ownerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = muted
        textSize = 24f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }
      canvas.drawText("Prop: $ownerName", padX, 148f, ownerPaint)
    }

    // Phone badge on top right
    val phoneLines = businessMobile
      .split(Regex("[/,\\n|]+"))
      .map { it.trim() }
      .filter { it.isNotBlank() }
      .take(2)
      .ifEmpty { listOf("63519 62294", "84011 89346") }

    val phoneBoxRect = RectF(w - padX - 310f, 64f, w - padX, 152f)
    val boxStroke = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = royalBlue
      style = Paint.Style.STROKE
      strokeWidth = 3.2f
    }
    canvas.drawRoundRect(phoneBoxRect, 18f, 18f, boxStroke)

    val circleFill = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = royalBlue
      style = Paint.Style.FILL
    }
    canvas.drawCircle(phoneBoxRect.left + 38f, phoneBoxRect.centerY(), 23f, circleFill)
    val whiteIconText = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      textSize = 25f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    canvas.drawText("\u260E", phoneBoxRect.left + 38f, phoneBoxRect.centerY() + 9f, whiteIconText)

    val phoneTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = navy
      textSize = 26f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    if (phoneLines.size == 1) {
      canvas.drawText(phoneLines[0], phoneBoxRect.left + 76f, phoneBoxRect.centerY() + 9f, phoneTextPaint)
    } else {
      canvas.drawText(phoneLines[0], phoneBoxRect.left + 76f, phoneBoxRect.top + 37f, phoneTextPaint)
      canvas.drawText(phoneLines[1], phoneBoxRect.left + 76f, phoneBoxRect.top + 70f, phoneTextPaint)
    }

    // Tagline & Address
    val centerNavyBold = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = navy
      textSize = 31f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    canvas.drawText(tagline, w / 2f, 204f, centerNavyBold)

    val centerAddrPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      color = navy
      textSize = 22.5f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    val clippedAddr = TextUtils.ellipsize(address, centerAddrPaint, contentW, TextUtils.TruncateAt.END).toString()
    canvas.drawText(clippedAddr, w / 2f, 240f, centerAddrPaint)

    // 2. Printer Brand Strip
    val brandY = 294f
    val brandCenterPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      textAlign = Paint.Align.CENTER
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    brandCenterPaint.color = navy
    brandCenterPaint.textSize = 22f
    canvas.drawText("TOSHIBA", padX + 62f, brandY, brandCenterPaint)

    val samRect = RectF(padX + 145f, brandY - 26f, padX + 295f, brandY + 8f)
    canvas.drawRoundRect(samRect, 17f, 17f, circleFill)
    brandCenterPaint.color = Color.WHITE
    brandCenterPaint.textSize = 20f
    canvas.drawText("SAMSUNG", samRect.centerX(), brandY - 2f, brandCenterPaint)

    brandCenterPaint.color = crimson
    brandCenterPaint.textSize = 26f
    canvas.drawText("Canon", padX + 370f, brandY, brandCenterPaint)

    brandCenterPaint.color = slate
    brandCenterPaint.textSize = 22f
    canvas.drawText("PANTUM", padX + 515f, brandY, brandCenterPaint)

    brandCenterPaint.color = crimson
    brandCenterPaint.textSize = 26f
    canvas.drawText("xerox", padX + 655f, brandY, brandCenterPaint)

    brandCenterPaint.color = royalBlue
    brandCenterPaint.textSize = 24f
    canvas.drawText("brother", padX + 795f, brandY, brandCenterPaint)

    brandCenterPaint.color = royalBlue
    brandCenterPaint.textSize = 24f
    canvas.drawText("EPSON", padX + 945f, brandY, brandCenterPaint)

    canvas.drawCircle(w - padX - 30f, brandY - 8f, 23f, circleFill)
    brandCenterPaint.color = Color.WHITE
    brandCenterPaint.textSize = 24f
    canvas.drawText("hp", w - padX - 30f, brandY, brandCenterPaint)

    // 3. Party & Bill Meta Boxes
    val metaTop = 330f
    val metaBottom = 456f
    val partyWidth = contentW * 0.62f
    val partyRect = RectF(padX, metaTop, padX + partyWidth, metaBottom)
    val billRect = RectF(partyRect.right + 20f, metaTop, w - padX, metaBottom)

    canvas.drawRoundRect(partyRect, 16f, 16f, boxStroke)
    canvas.drawRoundRect(billRect, 16f, 16f, boxStroke)

    val labelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = royalBlue
      textSize = 26f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val valPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      color = inkBlue
      textSize = 28f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val rulePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = ruleBlue
      strokeWidth = 2f
    }

    val customerName = payload.optString("customerName", "Walk-in Customer")
    val customerMobile = payload.optString("customerMobile", "—").ifBlank { "—" }

    canvas.drawText("M/s. :", partyRect.left + 22f, metaTop + 48f, labelPaint)
    val clippedCust = TextUtils.ellipsize(customerName, valPaint, partyRect.width() - 130f, TextUtils.TruncateAt.END).toString()
    canvas.drawText(clippedCust, partyRect.left + 106f, metaTop + 48f, valPaint)
    canvas.drawLine(partyRect.left + 102f, metaTop + 56f, partyRect.right - 22f, metaTop + 56f, rulePaint)

    canvas.drawText("Mob. :", partyRect.left + 22f, metaTop + 100f, labelPaint)
    canvas.drawText(customerMobile.take(28), partyRect.left + 106f, metaTop + 100f, valPaint)
    canvas.drawLine(partyRect.left + 102f, metaTop + 108f, partyRect.right - 22f, metaTop + 108f, rulePaint)

    val invoiceNo = payload.optString("invoiceNumber", "")
    val saleDate = payload.optString("saleDateFormatted", "")

    canvas.drawText("Bill No. :", billRect.left + 20f, metaTop + 48f, labelPaint)
    val clippedBill = TextUtils.ellipsize(invoiceNo, valPaint, billRect.width() - 155f, TextUtils.TruncateAt.START).toString()
    canvas.drawText(clippedBill, billRect.left + 135f, metaTop + 48f, valPaint)

    canvas.drawText("Date :", billRect.left + 20f, metaTop + 100f, labelPaint)
    canvas.drawText(saleDate, billRect.left + 108f, metaTop + 100f, valPaint)
    canvas.drawLine(billRect.left + 104f, metaTop + 108f, billRect.right - 20f, metaTop + 108f, rulePaint)

    // 4. Items Table
    val tableTop = 486f
    val headerH = 58f
    val rowH = 66f
    val totalFooterH = 74f

    val items = payload.optJSONArray("items")
    val summaryRows = payload.optJSONArray("summaryRows")
    val dataLines = ArrayList<Array<String>>()

    if (items != null) {
      for (i in 0 until items.length()) {
        val it = items.getJSONObject(i)
        dataLines.add(
          arrayOf(
            (i + 1).toString().padStart(2, '0'),
            it.optString("description", ""),
            it.optString("quantityStr", "1").padStart(2, '0'),
            it.optString("rateStr", "0"),
            it.optString("amountStr", "0"),
          ),
        )
      }
    }
    if (summaryRows != null) {
      for (j in 0 until summaryRows.length()) {
        val sObj = summaryRows.getJSONObject(j)
        dataLines.add(
          arrayOf(
            "",
            sObj.optString("label", ""),
            "",
            "",
            sObj.optString("value", ""),
          ),
        )
      }
    }

    val rowCount = maxOf(11, minOf(dataLines.size, 13))
    val rowsBottom = tableTop + headerH + rowCount * rowH
    val tableBottom = rowsBottom + totalFooterH

    val col1 = padX + contentW * 0.10f
    val col2 = padX + contentW * 0.56f
    val col3 = padX + contentW * 0.67f
    val col4 = padX + contentW * 0.82f

    // Blue Header Background
    val headerBgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = royalBlue
      style = Paint.Style.FILL
    }
    val headerPath = Path().apply {
      addRoundRect(
        RectF(padX, tableTop, w - padX, tableTop + headerH),
        floatArrayOf(14f, 14f, 14f, 14f, 0f, 0f, 0f, 0f),
        Path.Direction.CW,
      )
    }
    canvas.drawPath(headerPath, headerBgPaint)

    val thTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      textSize = 25f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    val thY = tableTop + 38f
    canvas.drawText("Sr.No", (padX + col1) / 2f, thY, thTextPaint)
    canvas.drawText("Description", (col1 + col2) / 2f, thY, thTextPaint)
    canvas.drawText("Qty.", (col2 + col3) / 2f, thY, thTextPaint)
    canvas.drawText("Rate", (col3 + col4) / 2f, thY, thTextPaint)
    canvas.drawText("Amount", (col4 + w - padX) / 2f, thY, thTextPaint)

    val thDivider = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.argb(130, 255, 255, 255)
      strokeWidth = 2f
    }
    for (cx in listOf(col1, col2, col3, col4)) {
      canvas.drawLine(cx, tableTop, cx, tableTop + headerH, thDivider)
    }

    // Table Rows & Grid Lines
    val colDivider = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = royalBlue
      strokeWidth = 2.2f
    }
    for (cx in listOf(col1, col2, col3, col4)) {
      canvas.drawLine(cx, tableTop + headerH, cx, rowsBottom, colDivider)
    }

    val cellCenter = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = inkBlue
      textSize = 25f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    val cellDesc = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      color = inkBlue
      textSize = 25f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }

    for (r in 0 until rowCount) {
      val rowTop = tableTop + headerH + r * rowH
      if (r > 0) {
        canvas.drawLine(padX, rowTop, w - padX, rowTop, rulePaint)
      }
      if (r < dataLines.size) {
        val d = dataLines[r]
        val textY = rowTop + 42f
        canvas.drawText(d[0], (padX + col1) / 2f, textY, cellCenter)
        val descStr = TextUtils.ellipsize(d[1], cellDesc, (col2 - col1) - 28f, TextUtils.TruncateAt.END).toString()
        canvas.drawText(descStr, col1 + 14f, textY, cellDesc)
        canvas.drawText(d[2], (col2 + col3) / 2f, textY, cellCenter)
        canvas.drawText(d[3], (col3 + col4) / 2f, textY, cellCenter)
        canvas.drawText(d[4], (col4 + w - padX) / 2f, textY, cellCenter)
      }
    }

    // Total Footer Row inside table
    val icePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = softIce
      style = Paint.Style.FILL
    }
    canvas.drawRect(col3, rowsBottom, w - padX, tableBottom, icePaint)
    canvas.drawLine(padX, rowsBottom, w - padX, rowsBottom, colDivider)
    canvas.drawLine(col3, rowsBottom, col3, tableBottom, colDivider)
    canvas.drawLine(col4, rowsBottom, col4, tableBottom, colDivider)

    // Payment Status Badge inside left side of total bar
    val statusLabel = payload.optString("paymentStatusLabel", "")
    if (statusLabel.isNotBlank()) {
      val isPending = statusLabel.contains("PENDING", true) || statusLabel.contains("CANCEL", true)
      val pillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = if (isPending) dangerBg else paidBg
        style = Paint.Style.FILL
      }
      val statusTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = if (isPending) dangerRed else paidGreen
        textSize = 22f
        typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      }
      val pillW = statusTextPaint.measureText(statusLabel) + 36f
      val pillRect = RectF(padX + 18f, rowsBottom + 16f, padX + 18f + pillW, tableBottom - 16f)
      canvas.drawRoundRect(pillRect, 10f, 10f, pillPaint)
      canvas.drawText(statusLabel, pillRect.left + 18f, rowsBottom + 45f, statusTextPaint)
    }

    val totalLabelPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = navy
      textSize = 27f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    val totalValPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = inkBlue
      textSize = 31f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    canvas.drawText("TOTAL", (col3 + col4) / 2f, rowsBottom + 48f, totalLabelPaint)
    canvas.drawText(payload.optString("grandTotalPlain", "0/-"), (col4 + w - padX) / 2f, rowsBottom + 48f, totalValPaint)

    // Outer table border
    canvas.drawRoundRect(RectF(padX, tableTop, w - padX, tableBottom), 14f, 14f, boxStroke)

    // 5. Words & Signature Boxes
    val footTop = tableBottom + 26f
    val footBottom = footTop + 124f
    val wordsRect = RectF(padX, footTop, padX + contentW * 0.62f, footBottom)
    val signRect = RectF(wordsRect.right + 20f, footTop, w - padX, footBottom)

    canvas.drawRoundRect(wordsRect, 16f, 16f, icePaint)
    canvas.drawRoundRect(wordsRect, 16f, 16f, boxStroke)
    canvas.drawRoundRect(signRect, 16f, 16f, boxStroke)

    val rsPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = crimson
      textSize = 26f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    val wordsPaint = TextPaint(Paint.ANTI_ALIAS_FLAG).apply {
      color = inkBlue
      textSize = 25f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
    }
    canvas.drawText("Rs. :", wordsRect.left + 20f, footTop + 42f, rsPaint)
    val words = payload.optString("amountInWords", "")
    val clippedWords = TextUtils.ellipsize(words, wordsPaint, wordsRect.width() - 40f, TextUtils.TruncateAt.END).toString()
    canvas.drawText(clippedWords, wordsRect.left + 20f, footTop + 88f, wordsPaint)
    canvas.drawLine(wordsRect.left + 20f, footTop + 98f, wordsRect.right - 20f, footTop + 98f, rulePaint)

    val forShopPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = crimson
      textSize = 24f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    val signOwnerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = muted
      textSize = 21f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    canvas.drawText("For, N.K Technologies", signRect.centerX(), footTop + 40f, forShopPaint)
    canvas.drawText(
      ownerName.ifBlank { "Authorised Signatory" },
      signRect.centerX(),
      footBottom - 22f,
      signOwnerPaint,
    )

    // 6. Jurisdiction Notice
    val jurY = footBottom + 44f
    canvas.drawCircle(padX + 14f, jurY - 8f, 13f, circleFill)
    val infoCharPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = Color.WHITE
      textSize = 18f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
      textAlign = Paint.Align.CENTER
    }
    canvas.drawText("i", padX + 14f, jurY - 2f, infoCharPaint)

    val jurPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = navy
      textSize = 23f
      typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD_ITALIC)
    }
    val jurText = payload.optString("jurisdictionText", "Subject to Ahmedabad Jurisdiction")
    canvas.drawText(jurText, padX + 38f, jurY, jurPaint)

    // 7. Bottom Two-Tone Blue Wave
    val skyWave = Path().apply {
      moveTo(0f, h - 88f)
      cubicTo(w * 0.28f, h - 32f, w * 0.65f, h - 135f, w, h - 94f)
      lineTo(w, h)
      lineTo(0f, h)
      close()
    }
    val skyPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
      color = skyBlue
      style = Paint.Style.FILL
    }
    canvas.drawPath(skyWave, skyPaint)

    val royalWave = Path().apply {
      moveTo(0f, h - 68f)
      cubicTo(w * 0.30f, h - 12f, w * 0.68f, h - 114f, w, h - 72f)
      lineTo(w, h)
      lineTo(0f, h)
      close()
    }
    canvas.drawPath(royalWave, headerBgPaint)
  }
}
