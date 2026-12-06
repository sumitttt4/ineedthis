/**
 * Search-facing copy for each tool page: the phrase people actually type (used for
 * the <title> and <h1>), a short specific intro, and real use cases. Unique per page
 * so tool pages aren't thin, near-duplicate content.
 */
export interface ToolSeo {
  /** Search phrase, used as the H1 and the start of the <title>. */
  h1: string;
  intro: string;
  uses: [string, string, string];
}

export const TOOL_SEO: Record<string, ToolSeo> = {
  // PDF
  "pdf-to-docx": {
    h1: "PDF to Word Converter",
    intro: "Turn a PDF into an editable Word document so you can fix a typo, update a CV or reuse text and tables without retyping.",
    uses: ["Edit a contract or form that only came as a PDF", "Update an old CV you only have as a PDF", "Copy tables out of a report into Word"],
  },
  "docx-to-pdf": {
    h1: "Word to PDF Converter",
    intro: "Save a Word document as a PDF that looks the same on every device, ready to email, print or upload to a portal.",
    uses: ["Send a CV or cover letter as a PDF", "Submit assignments that must be PDF", "Share a document that can't be edited by accident"],
  },
  "pdf-merge": {
    h1: "Merge PDF Files",
    intro: "Combine several PDFs into one file in the order you choose. Handy when a form asks for a single upload.",
    uses: ["Join scanned pages into one document", "Combine an application form with its supporting documents", "Put invoices for a month into one file"],
  },
  "pdf-split": {
    h1: "Split PDF",
    intro: "Pull out the pages you need, split every page into its own file, or cut a big PDF into parts small enough to email.",
    uses: ["Send just one chapter of a long PDF", "Separate a scanned batch into individual documents", "Split a large file to get under an upload limit"],
  },
  "pdf-compress": {
    h1: "Compress PDF",
    intro: "Make a PDF smaller while keeping it readable, so it fits through email and upload-size limits.",
    uses: ["Get a scanned document under a portal's size limit", "Email a PDF that's too big to attach", "Save space on documents you archive"],
  },
  "pdf-to-img": {
    h1: "PDF to JPG Converter",
    intro: "Export every PDF page as a high-resolution JPG or PNG image, packed in a ZIP.",
    uses: ["Post a page of a PDF on social media", "Insert a PDF page into slides as an image", "Share a document with someone who can't open PDFs"],
  },
  "xlsx-to-pdf": {
    h1: "Excel to PDF Converter",
    intro: "Turn an Excel sheet or CSV file into clean, paginated PDF tables you can print or share.",
    uses: ["Share a price list or schedule as a PDF", "Print a spreadsheet without fighting page breaks", "Attach data to a report in a fixed format"],
  },
  "md-to-pdf": {
    h1: "Markdown to PDF Converter",
    intro: "Render a Markdown file, including GitHub-style tables and code blocks, into a tidy PDF.",
    uses: ["Share README docs with non-developers", "Turn meeting notes into a PDF handout", "Export documentation for offline reading"],
  },
  "pdf-to-pptx": {
    h1: "PDF to PowerPoint Converter",
    intro: "Turn PDF pages into PowerPoint slides so you can present them or add your own notes.",
    uses: ["Present a PDF report in a meeting", "Reuse pages from a PDF deck", "Add speaker notes to slides that only came as a PDF"],
  },
  "pdf-watermark": {
    h1: "Add Watermark and Page Numbers to PDF",
    intro: "Stamp a text watermark like DRAFT or CONFIDENTIAL across your pages, or add page numbers.",
    uses: ["Mark a document as a draft before sharing", "Number the pages of a thesis or report", "Label copies you send to different people"],
  },
  "pdf-redact": {
    h1: "Redact PDF",
    intro: "Find and black out emails, phone numbers, card numbers and other personal data. Redacted pages are flattened so the text is really gone, not just covered.",
    uses: ["Remove personal details before sharing a bank statement", "Hide customer data in a document you send to support", "Clean up records before publishing them"],
  },
  "pdf-sign": {
    h1: "Sign PDF",
    intro: "Sign a PDF without printing or scanning. Type your signature in a normal or handwriting style, draw it, or upload a photo of it, then place it with your initials, name, the date and check marks on any page. No account, no watermark, nothing uploaded.",
    uses: ["Sign a rental agreement or offer letter", "Initial every page of a contract in one click", "Fill in your name and date on a form and sign it"],
  },
  "pdf-unlock": {
    h1: "Unlock PDF and Remove Password",
    intro: "Remove the password from a PDF you can open, or add AES-256 password protection to one you want to keep private.",
    uses: ["Stop typing the password every time you open a bank statement", "Password-protect a document before emailing it", "Make a PDF printable and searchable again"],
  },
  "images-to-pdf": {
    h1: "JPG to PDF Converter",
    intro: "Turn photos and scans into one PDF, one image per page, on A4, Letter or the image's own size.",
    uses: ["Combine phone photos of documents into one PDF", "Submit ID or certificate scans as a single file", "Make a simple photo booklet"],
  },
  "pdf-organize": {
    h1: "Rearrange PDF Pages",
    intro: "Rotate, reorder and delete PDF pages with live thumbnails, then save the result as a new PDF.",
    uses: ["Fix pages that were scanned sideways or upside down", "Move an appendix to the end", "Drop blank or duplicate pages"],
  },
  "pdf-page-numbers": {
    h1: "Add Page Numbers to PDF",
    intro: "Number the pages of a PDF in the style you want (1, Page 1, Page 1 of 9) and add a header or footer to every page. Pick the position and starting number, and skip the cover page if you like.",
    uses: ["Number a report or thesis before printing", "Add \"Confidential\" and the date to every page", "Put a company name in the footer of a proposal"],
  },
  "pdf-delete-pages": {
    h1: "Delete PDF Pages",
    intro: "Remove blank, duplicate or unwanted pages from a PDF. Type the page numbers or ranges, and get a new PDF without them.",
    uses: ["Drop a blank page from a scan", "Remove the cover before sending a document", "Cut pages with someone else's details out of a statement"],
  },
  "pdf-extract-pages": {
    h1: "Extract Pages from PDF",
    intro: "Pull the pages you need out of a long PDF into a new file. List pages and ranges in any order, and they're saved in that order.",
    uses: ["Send only the signed page of a contract", "Save one chapter of an e-book or manual", "Pull a single bill out of a yearly statement"],
  },
  "pdf-crop": {
    h1: "Crop PDF & Resize Pages",
    intro: "Trim white margins from every page automatically, crop by exact margins in millimetres, or fit every page to A4, Letter, Legal, A5 or A3. Text stays sharp.",
    uses: ["Remove wide margins so a PDF reads better on a phone", "Make mixed page sizes all A4 before printing", "Crop scanner borders off a scanned document"],
  },
  "pdf-colours": {
    h1: "PDF Dark Mode, Grayscale & Sepia",
    intro: "Invert a PDF into dark mode for reading at night, or turn it grayscale or sepia. A blend layer does it, so the text stays selectable and the file stays small.",
    uses: ["Read a long paper at night without the glare", "Print a colour PDF in black and white", "Give a document a warm, easy-on-the-eyes tint"],
  },
  "pdf-metadata": {
    h1: "PDF Metadata Remover & Privacy Check",
    intro: "See what a PDF reveals before you share it: author name, the software and computer it came from, dates, comments, attached files and scripts. Remove it all in one click, or edit the title, author and keywords.",
    uses: ["Remove your name from a PDF before sending it", "Check a PDF from someone else for scripts and attachments", "Set a proper title and author for a published document"],
  },
  "pdf-compare": {
    h1: "Compare Two PDFs",
    intro: "Spot the differences between two versions of a PDF. Pages appear side by side, and words added or removed on each page are marked, so you can check what changed in a contract or draft.",
    uses: ["Check what changed in a contract before signing", "Compare two drafts of a report", "Make sure a revised invoice only changed what it should"],
  },
  "pdf-repair": {
    h1: "Repair PDF",
    intro: "Fix a PDF that won't open or shows errors: a broken download, a truncated email attachment, or a file with a damaged index. The structure is rebuilt in your browser and the readable pages are saved to a new file.",
    uses: ["Open a PDF that says it's damaged", "Recover a download that was cut short", "Clean up a file that other tools refuse to process"],
  },
  "scan-to-pdf": {
    h1: "Scan to PDF with Your Phone Camera",
    intro: "Turn your phone into a document scanner. Take photos of pages, straighten each one by dragging its corners, make it look like a clean scan, and save every page as one PDF. Nothing is uploaded.",
    uses: ["Scan a signed form to send back", "Save receipts and bills as one PDF", "Digitise handwritten notes or a printed letter"],
  },
  "pdf-ocr": {
    h1: "OCR PDF: Make Scanned PDFs Searchable",
    intro: "Recognise the text in a scanned PDF or a photo of a page. You get a searchable PDF that looks exactly the same but lets you select, search and copy the words, and a plain text file. English, Hindi, Spanish, French, German and Portuguese.",
    uses: ["Search inside a scanned contract or book", "Copy text out of a photo of a document", "Make old scans readable by screen readers"],
  },
  "pdf-fill-form": {
    h1: "Fill PDF Form Online",
    intro: "Fill in the boxes of a PDF form on your phone or computer: text, check boxes, choices and drop-downs. Save it filled in, or lock the answers so they can't be changed. The form never leaves your device.",
    uses: ["Complete an application form without printing it", "Fill a government or bank form on your phone", "Lock answers before sending a form back"],
  },
  "pdf-to-excel": {
    h1: "PDF to Excel Converter",
    intro: "Get tables out of a PDF and into a spreadsheet. Rows and columns are rebuilt from where the text sits on each page, and numbers become real numbers you can sum. Save as Excel or CSV.",
    uses: ["Turn a bank statement into a spreadsheet", "Pull a price list or report table into Excel", "Get invoice line items as CSV"],
  },
  "pdf-flatten": {
    h1: "Flatten PDF",
    intro: "Lock filled-in form fields into the page so the answers can't be changed and show up in every viewer.",
    uses: ["Send a completed form that can't be edited", "Fix form answers that disappear in some apps", "Archive signed forms as plain pages"],
  },
  "pdf-to-text": {
    h1: "PDF to Text Converter",
    intro: "Extract all the text from a PDF into a plain .txt file, page by page, ready to search, copy into a document or feed to another tool.",
    uses: ["Copy text out of a PDF that won't let you select it cleanly", "Feed a document into another tool or script", "Search and quote from a long report"],
  },
  "ai-ocr": {
    h1: "AI OCR & Document Reader",
    intro: "Extract text, Markdown, or structured JSON tables from scanned PDFs, receipts, handwritten notes, and photos using Gemini 4 Hydrogen.",
    uses: ["Turn a scanned PDF into searchable Markdown text", "Extract line items and totals from receipts or invoices into JSON", "Summarize long PDFs or photos of documents in seconds"],
  },

  // Image
  "image-heic": {
    h1: "HEIC to JPG Converter",
    intro: "Convert iPhone HEIC and HEIF photos to JPG or PNG so they open on Windows, Android and any website.",
    uses: ["Upload iPhone photos to a site that rejects HEIC", "Open iPhone photos on a Windows PC", "Share photos with Android friends"],
  },
  "image-compress-kb": {
    h1: "Compress Image to KB",
    intro: "Shrink a photo to an exact size like 20 KB, 50 KB or 200 KB, the limits that exam, job and government portals ask for.",
    uses: ["Get a photo under 50 KB for an application form", "Resize a signature image to 20 KB", "Make images load faster on a website"],
  },
  "image-exif": {
    h1: "Remove EXIF Data and GPS Location",
    intro: "Strip hidden metadata such as GPS location, camera details and dates from photos before you share them.",
    uses: ["Hide your home location before posting a photo", "Remove camera and device info from images", "Clean photos before selling something online"],
  },
  "image-convert": {
    h1: "Convert Images to JPG, PNG or WebP",
    intro: "Convert one image or a whole batch between JPG, PNG and WebP, then download them together as a ZIP.",
    uses: ["Turn WebP downloads into JPGs that open everywhere", "Make PNGs with transparency for design work", "Convert photos to WebP to speed up a website"],
  },
  "image-passport": {
    h1: "Passport Size Photo Maker",
    intro: "Tile a passport photo in standard sizes such as 35×45 mm and 2×2 inch onto a 4×6 or A4 sheet with cut lines, ready to print.",
    uses: ["Print passport photos at a photo kiosk for less", "Make visa or ID photos at home", "Fit several copies on one print"],
  },
  "image-favicon": {
    h1: "Favicon Generator",
    intro: "Create every favicon and app icon size a website needs, from 16 px to 512 px, plus favicon.ico and a web manifest, in one ZIP.",
    uses: ["Add a favicon to a new website", "Make home-screen icons for a web app", "Update a logo across every icon size at once"],
  },
  "image-resize": {
    h1: "Resize Image",
    intro: "Change an image's width and height in pixels, keeping the aspect ratio locked if you want.",
    uses: ["Make a photo fit a profile picture size", "Shrink large photos before emailing", "Prepare images for a blog or store"],
  },
  "image-bg-remove": {
    h1: "Remove Background from Image",
    intro: "AI cuts the person out of a photo and gives you a transparent PNG, or a white, black or blue background. The AI runs on your device, so the photo isn't uploaded.",
    uses: ["Make a clean profile or LinkedIn photo", "Create a white-background photo for an ID or form", "Cut yourself out for a thumbnail or poster"],
  },
  "text-to-image": {
    h1: "Text to Image Maker",
    intro: "Type a quote or message, pick a shader background and a font (Hindi works too) and share it as a picture.",
    uses: ["Share a quote on Instagram or WhatsApp status", "Make a quick announcement graphic", "Turn a thought into a shareable card"],
  },
  "image-crop": {
    h1: "Crop Image",
    intro: "Crop to 1:1, 4:5, 16:9 and other ratios, rotate and flip, with a live preview.",
    uses: ["Make a square photo for a profile picture", "Crop for an Instagram post or story", "Straighten a sideways photo"],
  },
  "image-text": {
    h1: "Add Text to Image",
    intro: "Put a caption, photo credit or tiled watermark on a picture.",
    uses: ["Watermark photos before posting them", "Add a caption to a meme or announcement", "Credit the photographer on an image"],
  },
  "image-colors": {
    h1: "Color Palette from Image",
    intro: "Pull the main colors out of any image and copy their hex codes.",
    uses: ["Match a website's colors to a photo", "Build a brand palette from a mood board", "Find the exact color in a screenshot"],
  },
  "screenshot-beautify": {
    h1: "Screenshot Beautifier",
    intro: "Frame a screenshot on a gradient with padding, rounded corners and a soft shadow, ready to post.",
    uses: ["Share app screenshots on X or LinkedIn", "Make product images for a launch", "Add polish to screenshots in docs"],
  },

  // Video & audio
  "universal-video-downloader": {
    h1: "Video Downloader",
    intro: "Paste a public video link to save it as MP4, or as MP3 for audio only. Only download videos you own or have permission to save.",
    uses: ["Save your own posts and clips", "Keep a copy of a public video you have rights to", "Grab audio from a video you made"],
  },
  "video-to-mp4": {
    h1: "Convert Video to MP4",
    intro: "Convert MOV, WebM, MKV and other videos to MP4, the format that plays on every phone, browser and editor.",
    uses: ["Make iPhone MOV videos play on Windows", "Convert screen recordings for uploading", "Fix videos that won't play in an app"],
  },
  "video-compress-mb": {
    h1: "Compress Video",
    intro: "Shrink a video to a target size, like 20 MB for Discord or 25 MB for email, while keeping it watchable.",
    uses: ["Send a video on Discord without Nitro", "Attach a clip to an email", "Save phone storage"],
  },
  "video-trim": {
    h1: "Trim Video",
    intro: "Cut the start and end of a video quickly without losing quality, or trim exactly to the frame.",
    uses: ["Cut a highlight out of a longer clip", "Remove dead air at the start of a recording", "Shorten a video to fit a time limit"],
  },
  "video-to-gif": {
    h1: "Video to GIF Converter",
    intro: "Turn a video clip into a smooth GIF with your choice of frame rate, width and looping.",
    uses: ["Make a reaction GIF", "Show a product feature in a README or tweet", "Loop a short moment from a video"],
  },
  "audio-extract-convert": {
    h1: "MP4 to MP3 Converter",
    intro: "Extract the audio from a video, or convert audio between MP3, WAV, M4A, OGG and Opus.",
    uses: ["Save the audio of a lecture or podcast video", "Convert a WAV recording to a smaller MP3", "Get a song's audio from your own video"],
  },
  "audio-booster": {
    h1: "Increase Audio Volume",
    intro: "Make quiet recordings louder, or normalize the loudness so everything plays at a steady level.",
    uses: ["Fix a voice note that's too quiet", "Boost a lecture recording", "Even out volume across podcast clips"],
  },
  "screen-recorder": {
    h1: "Screen Recorder",
    intro: "Record your screen, a window or a browser tab with microphone and system sound, right in the browser. No install, no watermark, no time limit.",
    uses: ["Record a tutorial or bug report", "Capture a presentation with your voice", "Save a video call or demo"],
  },
  "transcribe-audio": {
    h1: "Transcribe Audio to Text",
    intro: "Turn recordings, voice notes, lectures and videos into text with Whisper AI, in 99 languages including Hindi. It runs on your device, so recordings aren't uploaded.",
    uses: ["Get notes from a lecture or meeting recording", "Turn a voice note into text you can search", "Transcribe an interview for an article"],
  },
  "auto-subtitles": {
    h1: "Subtitle Generator",
    intro: "Create SRT and VTT subtitles for any video with AI, or translate speech into English subtitles, then preview them on your video.",
    uses: ["Add captions to Reels, Shorts and YouTube videos", "Make videos accessible for viewers who are deaf or hard of hearing", "Translate a video's speech into English subtitles"],
  },
  "video-mute": {
    h1: "Remove Audio from Video",
    intro: "Strip the sound from a video without re-encoding, so the picture stays exactly the same.",
    uses: ["Remove background noise or music before posting", "Make a silent clip for a presentation", "Remove copyrighted music from your own video"],
  },
  "audio-trim": {
    h1: "Audio Cutter and Ringtone Maker",
    intro: "Cut a section of a song or recording with fade in and fade out, and save it as MP3 or as an iPhone ringtone (M4R).",
    uses: ["Make a ringtone from your favorite song", "Cut a clip from a podcast", "Trim silence from a recording"],
  },
  "video-speed": {
    h1: "Change Video Speed",
    intro: "Speed up or slow down a video from 0.25× to 4×, with the audio pitch kept natural.",
    uses: ["Make a time-lapse from a long clip", "Slow down a sports or dance move", "Speed up a tutorial recording"],
  },
  "video-rotate": {
    h1: "Rotate Video",
    intro: "Fix sideways or upside-down phone videos by rotating 90° or 180°, or flip them.",
    uses: ["Fix a video recorded in the wrong orientation", "Mirror a selfie video", "Turn a landscape clip for vertical viewing"],
  },
  "voice-recorder": {
    h1: "Online Voice Recorder",
    intro: "Record your microphone in the browser and save it as WebM or MP3. Nothing is uploaded.",
    uses: ["Record a voice memo or quick idea", "Practice a speech or presentation", "Record a voice-over for a video"],
  },

  // Data & archives
  "archive-zip": {
    h1: "Zip and Unzip Files",
    intro: "Open ZIP files to get what's inside, or pack several files into one ZIP, without installing anything.",
    uses: ["Open a ZIP on a computer without an unzip app", "Bundle files to send as one attachment", "Pull one file out of a large archive"],
  },
  "data-convert": {
    h1: "JSON to CSV Converter",
    intro: "Convert data between JSON, CSV and Excel (XLSX) instantly.",
    uses: ["Open API data in Excel or Google Sheets", "Turn a spreadsheet into JSON for an app", "Convert a CSV export to XLSX"],
  },
  "file-hash": {
    h1: "Checksum Calculator (SHA-256, MD5)",
    intro: "Calculate SHA-256, SHA-1 and MD5 checksums to check that a download or backup hasn't been changed or corrupted.",
    uses: ["Verify a downloaded installer matches the published hash", "Check a backup copy is identical", "Compare two files without opening them"],
  },
  "qr-studio": {
    h1: "QR Code Generator",
    intro: "Make QR codes for links, Wi-Fi, UPI payments and contacts, and download them as PNG or SVG. No sign-up, and the codes never expire.",
    uses: ["Share your Wi-Fi with guests", "Put a UPI payment QR on your shop counter", "Add a link QR code to a poster or menu"],
  },

  // Text & dev
  "word-counter": {
    h1: "Word Counter",
    intro: "Count words, characters, sentences and paragraphs as you type, with reading and speaking time.",
    uses: ["Stay within an essay or application word limit", "Check a post fits a character limit", "Time a speech"],
  },
  "case-converter": {
    h1: "Case Converter",
    intro: "Change text to UPPER, lower, Title or Sentence case, or camelCase, snake_case, kebab-case and URL slugs.",
    uses: ["Fix text typed with Caps Lock on", "Format headings in title case", "Turn names into variable names or URL slugs"],
  },
  "json-formatter": {
    h1: "JSON Formatter and Validator",
    intro: "Pretty-print, minify or sort JSON, and see exactly which line and column an error is on.",
    uses: ["Read a minified API response", "Find the syntax error in a config file", "Sort keys to compare two JSON files"],
  },
  "base64-tool": {
    h1: "Base64 Encode and Decode",
    intro: "Encode or decode Base64, UTF-8 safe and with a URL-safe option, and turn files into data URLs.",
    uses: ["Decode a Base64 string from an API or email", "Embed a small image as a data URL", "Encode credentials for an HTTP header"],
  },
  "url-encoder": {
    h1: "URL Encode and Decode",
    intro: "Encode or decode URLs and percent-encoded text, and see every part of a link, including each query parameter, decoded and listed.",
    uses: ["Read a long tracking link", "Encode text safely for a query string", "Debug a redirect URL"],
  },
  "uuid-password": {
    h1: "Password Generator",
    intro: "Create strong random passwords with a strength estimate, and generate UUID v4s in bulk. Generated on your device, never sent anywhere.",
    uses: ["Make a strong password for a new account", "Generate test IDs for a database", "Create a Wi-Fi password that's hard to guess"],
  },
  "timestamp-converter": {
    h1: "Unix Timestamp Converter",
    intro: "Convert Unix time in seconds or milliseconds to a readable date and back, with a live clock.",
    uses: ["Read timestamps in logs", "Set an expiry time in an API request", "Check when a record was created"],
  },
  "text-diff": {
    h1: "Text Compare (Diff Checker)",
    intro: "Compare two texts line by line or word by word, with additions and removals highlighted.",
    uses: ["See what changed between two drafts", "Compare two config files", "Check edits made to a contract"],
  },

  "pdf-editor": {
    h1: "PDF Editor",
    intro: "Edit a PDF in your browser: click any text to change it, add new text, white out mistakes, highlight, draw boxes and arrows, and sign it. Free, with no upload and no watermark.",
    uses: ["Fill in a form that has no fillable fields", "Add a signature and date to a contract", "Mark up a document with comments and highlights"],
  },
  "screenshot-editor": {
    h1: "Screenshot Editor",
    intro: "Paste a screenshot and mark it up: arrows, boxes, highlights and text to point things out, and pixelation to hide what's private. Copy it back to the clipboard or download a PNG.",
    uses: ["Point out a bug for a developer or support team", "Explain steps in a how-to or a chat", "Hide names and numbers before sharing a screenshot"],
  },
  "photo-editor": {
    h1: "Photo Editor",
    intro: "Fix and style a photo in your browser: brightness, contrast, saturation and warmth, one-tap filters like black and white and sepia, plus rotate and flip. Full resolution, nothing uploaded.",
    uses: ["Brighten a dark phone photo", "Make a black-and-white portrait", "Straighten a photo that was saved sideways"],
  },
  "pdf-rotate": {
    h1: "Rotate PDF Pages",
    intro: "Turn sideways or upside-down PDF pages the right way up. Rotate every page, odd or even pages, or the ones you pick; text stays sharp.",
    uses: ["Fix pages a scanner fed in sideways", "Turn landscape tables upright for reading", "Straighten a PDF before merging it with others"],
  },
  "image-redact": {
    h1: "Blur Image & Redact Screenshot",
    intro: "Drag over faces, names, phone or account numbers in a photo or screenshot to black them out, pixelate or blur them, before you share it.",
    uses: ["Hide personal details in a screenshot before posting it", "Blur faces or number plates in a photo", "Black out an account number on a document photo"],
  },
  "video-frames": {
    h1: "Extract Frames from Video",
    intro: "Save still images from a video at full resolution: pick how many frames you want spread across the video, or grab one every few seconds.",
    uses: ["Pick the sharpest still for a thumbnail", "Make a storyboard of a clip", "Save a moment from a phone video as a photo"],
  },
  "jwt-decoder": {
    h1: "JWT Decoder",
    intro: "Paste a JSON Web Token to read its header and payload, with issued and expiry times in your local time. The token never leaves this page.",
    uses: ["Check why an API says your token expired", "See which scopes or roles a token carries", "Debug a login flow without pasting tokens into a third-party site"],
  },
  "regex-tester": {
    h1: "Regex Tester",
    intro: "Write a JavaScript regular expression and see every match highlighted in your text as you type, with capture groups listed.",
    uses: ["Build a pattern to pull emails or IDs out of logs", "Check a validation rule before shipping it", "Learn how flags like g, i and m change a match"],
  },
  "hash-generator": {
    h1: "Hash Generator (MD5, SHA-256)",
    intro: "Get the MD5, SHA-1, SHA-256, SHA-384 and SHA-512 hash of any text, updated as you type, computed by your browser.",
    uses: ["Compare a value against a published hash", "Make a cache key or fingerprint for a string", "Check what an API signature step should produce"],
  },
  "lorem-ipsum": {
    h1: "Lorem Ipsum Generator",
    intro: "Generate placeholder text by paragraphs, sentences or words, starting with the classic \"Lorem ipsum\" or not.",
    uses: ["Fill a design mockup with realistic text", "Test how a layout handles long paragraphs", "Seed a database with dummy descriptions"],
  },
  "slug-generator": {
    h1: "Slug Generator",
    intro: "Turn titles into clean, lowercase URL slugs. Accents are converted, symbols are removed, and you can cap the length. Works on many lines at once.",
    uses: ["Make URLs for blog posts or products", "Create file names from titles", "Clean up a list of headings for anchors"],
  },
  "text-cleaner": {
    h1: "Remove Duplicate Lines",
    intro: "Paste a list to remove duplicate and empty lines, trim stray spaces and sort it A to Z, with a before and after line count.",
    uses: ["Deduplicate a list of emails or phone numbers", "Clean up a keyword list copied from a spreadsheet", "Sort names alphabetically"],
  },
  "contrast-checker": {
    h1: "Color Contrast Checker",
    intro: "Check whether a text colour is readable on a background, with the WCAG contrast ratio and pass or fail for AA and AAA.",
    uses: ["Make sure button text is readable", "Pass an accessibility audit", "Pick a brand colour that works on white and dark backgrounds"],
  },
  "markdown-to-html": {
    h1: "Markdown to HTML Converter",
    intro: "Convert Markdown, including tables and task lists, to clean HTML with a live preview. Scripts and unsafe links are stripped.",
    uses: ["Paste a README into a website or CMS", "Turn notes into an email newsletter", "Preview Markdown before publishing"],
  },

  // P2P
  "p2p-transfer": {
    h1: "Send Large Files Peer to Peer",
    intro: "Send files directly from one browser to another over an encrypted connection, with no upload to a server and no size cap from us.",
    uses: ["Send a large video to a friend", "Move files between your phone and computer", "Share files without a cloud account"],
  },

  // Design & CSS
  "css-gradient-generator": {
    h1: "CSS Gradient Generator",
    intro: "Design linear, radial and conic CSS gradients with multi-stop controls, angle sliders and curated presets, then copy clean CSS or Tailwind.",
    uses: ["Build hero and button backgrounds", "Export arbitrary Tailwind gradient classes", "Experiment with conic and mesh color transitions"],
  },
  "css-shadow-generator": {
    h1: "CSS Box Shadow Generator",
    intro: "Craft layered, realistic CSS box shadows with X/Y offsets, blur, spread, opacity and inset toggles with a live card preview.",
    uses: ["Create soft elevation shadows for UI cards", "Stack multiple shadows for natural depth", "Generate inset borders and neumorphic styles"],
  },
  "color-converter": {
    h1: "Color Picker & Converter",
    intro: "Pick any color and convert instantly between HEX, RGB, HSL, OKLCH and CMYK, with a 10-step tint and shade scale.",
    uses: ["Convert brand hex codes to modern OKLCH", "Get CMYK values for print layouts", "Pick lighter and darker shades for hover states"],
  },
  "color-palette-generator": {
    h1: "Color Palette Generator",
    intro: "Generate harmonious 5-color palettes using analogous, complementary, triadic and monochrome rules, lock favorites and export CSS variables.",
    uses: ["Start a new site's color theme quickly", "Lock a brand primary and explore accent colors", "Copy ready-to-use :root CSS custom properties"],
  },
  "border-radius-generator": {
    h1: "Border Radius & Blob Generator",
    intro: "Tune 4-corner pixel border radii or organic 8-value percentage CSS blobs with a live preview and one-click CSS copy.",
    uses: ["Design asymmetric cards and pill badges", "Create organic decorative blobs without SVG", "Preview corner curvature visually"],
  },
  "type-scale-generator": {
    h1: "Typography Scale Generator",
    intro: "Calculate balanced modular heading and body type scales from Minor Second to Golden Ratio and copy CSS custom properties.",
    uses: ["Establish a consistent heading hierarchy", "Convert modular px sizes cleanly into rem", "Preview real copy across every scale step"],
  },
  "svg-viewer-optimizer": {
    h1: "SVG Viewer & Optimizer",
    intro: "Preview SVGs on checkerboard, light or dark canvases, strip comments and metadata, copy Data URIs or export crisp PNGs.",
    uses: ["Inspect icons before adding them to code", "Shrink SVG file size by removing editor cruft", "Export an SVG as a 2× or 4× PNG"],
  },
  "social-image-resizer": {
    h1: "Social Media Image Resizer",
    intro: "Resize photos to exact Instagram, X, LinkedIn, YouTube Thumbnail and Open Graph dimensions with blur-fill, crop or solid padding.",
    uses: ["Fit a landscape photo cleanly into a 1080×1920 Story", "Create crisp 1200×630 OG preview cards", "Resize headers for X and LinkedIn without distortion"],
  },
  "code-to-image": {
    h1: "Code to Image Generator",
    intro: "Turn code snippets into clean 2× PNG cards with syntax highlighting, window dots and gradient backdrops, ready to share.",
    uses: ["Share readable code snippets on X or LinkedIn", "Add crisp code visuals to blog posts and slides", "Export dark or light theme cards without watermarks"],
  },

  // Business & Finance
  "invoice-generator": {
    h1: "Free Invoice Generator (PDF)",
    intro: "Create itemized client invoices with tax, discounts and multi-currency totals right in your browser, then download a clean PDF.",
    uses: ["Bill freelance or agency clients without signing up", "Generate GST or VAT itemized invoices quickly", "Keep client billing data private on your own device"],
  },
  "receipt-generator": {
    h1: "Payment Receipt Generator (PDF)",
    intro: "Generate clean, printable payment receipts with automatic amount-in-words and instant PDF export.",
    uses: ["Issue rent, tuition or freelance payment receipts", "Record cash, bank transfer or UPI payments cleanly", "Download a tidy PDF receipt in seconds"],
  },
  "margin-markup-calculator": {
    h1: "Profit Margin & Markup Calculator",
    intro: "Enter cost and selling price to calculate gross profit, profit margin percentage, markup percentage and pricing multiplier.",
    uses: ["Price retail or SaaS offerings accurately", "Avoid confusing margin percentage with markup", "Check gross profit per unit sold"],
  },
  "gst-vat-calculator": {
    h1: "GST & VAT Tax Calculator",
    intro: "Add tax to a net price or extract tax from an inclusive total, with quick presets for 5%, 12%, 18%, 28% and CGST/SGST splits.",
    uses: ["Calculate Indian GST with CGST and SGST breakdown", "Reverse-calculate pre-tax price from a receipt total", "Verify VAT totals on quotes and invoices"],
  },
  "emi-loan-calculator": {
    h1: "Loan & EMI Calculator",
    intro: "Calculate monthly loan EMI, total interest paid and a year-by-year amortization breakdown for home, car or personal loans.",
    uses: ["Compare loan tenures and interest rates", "See how much total interest a loan really costs", "Plan monthly budgets before borrowing"],
  },
  "compound-interest-calculator": {
    h1: "Compound Interest & SIP Calculator",
    intro: "Project long-term investment growth from a lump sum plus monthly SIP contributions with total invested vs. estimated returns.",
    uses: ["Plan monthly SIP or index fund goals", "See the impact of compounding over 10–30 years", "Compare different expected annual return rates"],
  },
  "percentage-calculator": {
    h1: "Percentage Calculator",
    intro: "Solve everyday percentage math instantly: find X% of Y, what percent X is of Y, and percentage increase or decrease.",
    uses: ["Calculate sale discounts and tips quickly", "Measure month-over-month revenue growth", "Compute exam scores and ratios"],
  },
  "amount-in-words": {
    h1: "Number to Words Converter",
    intro: "Spell out numbers and currency amounts in words using either Indian (Lakhs/Crores) or International (Millions/Billions) systems.",
    uses: ["Write exact rupee or dollar wording on cheques", "Verify large invoice totals in words", "Convert figures between Indian and international naming"],
  },

  // Utilities & Calculators
  "unit-converter": {
    h1: "Unit Converter",
    intro: "Convert across 12 everyday and engineering categories — length, weight, temperature, data storage, area, volume, speed, time, pressure and more.",
    uses: ["Convert metric and imperial measurements quickly", "Switch between MB, GB, TB and bits accurately", "See every unit in a category side by side"],
  },
  "scientific-calculator": {
    h1: "Scientific Calculator",
    intro: "Evaluate full mathematical expressions with trigonometry, logarithms, roots, powers, factorials, DEG/RAD mode and clickable history.",
    uses: ["Solve multi-step algebra and physics formulas", "Use keyboard or keypad with saved calculation history", "Switch cleanly between degrees and radians"],
  },
  "date-diff-calculator": {
    h1: "Date Difference & Age Calculator",
    intro: "Calculate exact years, months, days, weeks and business days between any two dates, or add and subtract days from a date.",
    uses: ["Find exact age in years, months and days", "Count working weekdays between project milestones", "Calculate a 90-day notice or deadline date"],
  },
  "timezone-converter": {
    h1: "World Clock & Timezone Converter",
    intro: "Compare live clocks or convert any scheduled meeting time across IST, UTC, EST, PST, London, Berlin, Dubai, Singapore, Tokyo and Sydney.",
    uses: ["Schedule international meetings without timezone mistakes", "Check DST-accurate local times across teams", "Convert a UTC release timestamp to local clocks"],
  },
  "pomodoro-timer": {
    h1: "Pomodoro Timer & Stopwatch",
    intro: "Stay focused with 25/5/15 Pomodoro intervals, a gentle audio chime, session counter and a built-in lap stopwatch.",
    uses: ["Run distraction-free 25-minute deep work sprints", "Track study sessions without installing an app", "Time tasks or workouts with lap splits"],
  },
  "bmi-calorie-calculator": {
    h1: "BMI & Daily Calorie Calculator",
    intro: "Calculate your Body Mass Index (BMI), resting metabolic rate (BMR) and daily maintenance calories (TDEE) by activity level.",
    uses: ["Estimate daily maintenance and deficit calorie targets", "Check BMI category using height and weight", "Adjust nutrition targets for different activity levels"],
  },
  "aspect-ratio-calculator": {
    h1: "Aspect Ratio & Pixel Calculator",
    intro: "Find the simplified aspect ratio of any pixel resolution, calculate proportional resize dimensions and copy CSS aspect-ratio rules.",
    uses: ["Resize video or thumbnail dimensions without stretching", "Check whether an image matches 16:9, 4:5 or 1:1", "Copy exact CSS aspect-ratio values for responsive boxes"],
  },
  "number-base-converter": {
    h1: "Number Base & Roman Converter",
    intro: "Convert integers live between Binary (base 2), Octal (base 8), Decimal (base 10), Hexadecimal (base 16) and Roman numerals.",
    uses: ["Debug hex addresses and binary bitmasks", "Convert between decimal and hexadecimal quickly", "Turn years or chapter numbers into Roman numerals"],
  },

  // Expanded Text & Dev
  "cron-explainer": {
    h1: "Cron Expression Parser & Schedule Preview",
    intro: "Validate 5-field cron expressions, load common schedule presets and preview the exact next 8 run times in your local timezone.",
    uses: ["Verify GitHub Actions or Linux crontab schedules before deploying", "Check weekday and step-interval timing", "Pick a working cron preset without memorizing syntax"],
  },
  "sql-formatter": {
    h1: "SQL Formatter & Minifier",
    intro: "Beautify messy SQL queries with clean clause line breaks and uppercase keywords, or minify queries to a single line.",
    uses: ["Make complex JOIN and GROUP BY queries readable", "Clean up SQL copied from application logs", "Minify a query before pasting into a config or URL"],
  },
  "yaml-json-converter": {
    h1: "YAML to JSON & JSON to YAML Converter",
    intro: "Convert YAML configuration files to JSON and JSON back to clean YAML directly in your browser without uploading secrets.",
    uses: ["Convert Kubernetes, Docker Compose or GitHub Actions YAML to JSON", "Turn API JSON payloads into readable YAML configs", "Keep private config files strictly on your device"],
  },
  "xml-formatter": {
    h1: "XML Formatter & Validator",
    intro: "Validate XML structure, pretty-print nested tags with tidy indentation or minify XML payloads locally.",
    uses: ["Inspect RSS feeds, sitemaps and SOAP responses", "Spot unclosed tags or syntax errors fast", "Minify XML before embedding in a payload"],
  },
  "html-playground": {
    h1: "HTML, CSS & JavaScript Playground",
    intro: "Prototype HTML, CSS and JavaScript snippets with an instant sandboxed preview and download as a standalone .html file.",
    uses: ["Test CSS layouts and UI snippets quickly", "Experiment with vanilla JS interactions in a safe sandbox", "Export a single-file HTML demo to share"],
  },
  "curl-converter": {
    h1: "cURL to Fetch, Axios & Python Converter",
    intro: "Paste any cURL command to convert its URL, method, headers and body into JavaScript fetch(), Axios or Python requests code.",
    uses: ["Turn API documentation cURL examples into app code", "Convert Chrome DevTools 'Copy as cURL' requests cleanly", "Generate Python requests scripts in one click"],
  },
  "html-entities": {
    h1: "HTML Entity Encoder & Decoder",
    intro: "Escape reserved HTML characters like <, >, & and quotes into safe entities, or decode entity-encoded text back to plain characters.",
    uses: ["Display code snippets safely inside HTML pages", "Decode &amp; and &quot; strings from APIs or RSS", "Prevent broken markup when pasting raw text"],
  },
  "json-to-typescript": {
    h1: "JSON to TypeScript & JSON Schema Generator",
    intro: "Paste a JSON response to infer nested TypeScript interfaces or a Draft-07 JSON Schema immediately in your browser.",
    uses: ["Type REST API responses in TypeScript without hand-writing interfaces", "Generate a starting JSON Schema for validation", "Keep internal API payloads completely offline"],
  },
  "json-diff": {
    h1: "JSON Diff & Structural Compare",
    intro: "Compare two JSON documents structurally to see added, removed and changed keys regardless of formatting or key order.",
    uses: ["Compare two API responses after a backend change", "Audit config changes between staging and production", "Ignore whitespace noise and focus on real value diffs"],
  },
  "markdown-table-generator": {
    h1: "Markdown Table Generator",
    intro: "Create GitHub-flavored Markdown tables visually with editable cells, add/remove rows and columns, and left/center/right alignment.",
    uses: ["Add comparison tables to GitHub READMEs and PRs", "Align numeric columns cleanly without counting pipes", "Copy valid GFM table syntax in one click"],
  },
  "html-to-markdown": {
    h1: "HTML to Markdown Converter",
    intro: "Convert HTML headings, paragraphs, links, lists, blockquotes and code blocks into clean Markdown right in your browser.",
    uses: ["Migrate rich HTML articles into Markdown docs or blogs", "Clean up pasted web content for Notion or Obsidian", "Convert email HTML into plain Markdown notes"],
  },
  "gitignore-generator": {
    h1: ".gitignore File Generator",
    intro: "Select your languages, frameworks, operating systems and editors to build a clean, combined .gitignore file ready to download.",
    uses: ["Start a new repository without committing node_modules or .env", "Combine Node, Next.js, Python, Docker and macOS rules", "Download a ready-to-drop .gitignore file"],
  },
  "http-status-reference": {
    h1: "HTTP Status Code Reference",
    intro: "Searchable cheat sheet of HTTP 1xx through 5xx status codes with concise explanations of when each code is used.",
    uses: ["Pick the right 4xx error code for an API endpoint", "Look up the difference between 301, 302, 307 and 308", "Diagnose 502, 503 and 504 gateway errors"],
  },
  "utm-builder": {
    h1: "UTM Campaign URL Builder",
    intro: "Build validated UTM tracking URLs with source, medium, campaign, term and content parameters for clean analytics attribution.",
    uses: ["Tag links for X, LinkedIn, newsletters and ads", "Prevent broken query strings when URLs already have parameters", "Keep campaign naming consistent across launches"],
  },
  "chmod-calculator": {
    h1: "Chmod Permissions Calculator",
    intro: "Toggle Owner, Group and Public read, write and execute flags to get the exact octal code, symbolic string and chmod command.",
    uses: ["Set safe 600 permissions on SSH private keys", "Verify 755 vs 644 permissions for web servers and scripts", "Translate -rwxr-xr-x symbolic permissions visually"],
  },
  "passphrase-pin-generator": {
    h1: "Passphrase, PIN & Secret Key Generator",
    intro: "Generate Diceware-style memorable passphrases, numeric PINs, Nano IDs and 256-bit Hex/Base64URL API secrets using Web Crypto.",
    uses: ["Create strong yet readable passphrases for master accounts", "Generate 256-bit JWT_SECRET or webhook signing keys locally", "Produce random PINs and URL-safe Nano IDs"],
  },

  // Expanded Data & Archives
  "csv-studio": {
    h1: "CSV Viewer & Editor Studio",
    intro: "Open any CSV file locally to search, sort columns, edit cells inline and export clean CSV, JSON or SQL INSERT statements.",
    uses: ["Inspect and filter exported spreadsheets without Excel", "Fix typos in a CSV and re-download cleanly", "Turn a CSV table into JSON or SQL INSERT rows"],
  },
  "mock-data-generator": {
    h1: "Mock Data Generator (JSON, CSV, SQL)",
    intro: "Generate up to 500 realistic fake records with UUIDs, names, emails, companies, cities, prices and dates in JSON, CSV or SQL.",
    uses: ["Seed local databases and staging environments", "Populate frontend tables and charts with realistic data", "Test CSV importers with hundred-row sample files"],
  },
  "file-inspector": {
    h1: "File Inspector & Magic Bytes Analyzer",
    intro: "Drop any file to inspect its true magic-byte format, Shannon entropy, SHA-256 hash and raw hex/ASCII header dump locally.",
    uses: ["Identify a file whose extension is missing or wrong", "Check whether a binary is compressed or encrypted via entropy", "Inspect file header magic bytes without a hex editor"],
  },
  "duplicate-file-finder": {
    h1: "Duplicate File Finder",
    intro: "Select multiple files to detect byte-identical duplicates locally using SHA-256 hashing and see how much space duplicates use.",
    uses: ["Spot duplicate photos or PDFs in a downloads folder", "Verify whether two differently named files are identical", "Audit backups without uploading private files"],
  },
  "batch-file-rename": {
    h1: "Batch File Renamer",
    intro: "Add prefixes, suffixes, find-and-replace text, lowercase slugs and sequential numbering to many files and download them in one ZIP.",
    uses: ["Number a batch of photos or invoices cleanly (_001, _002)", "Replace spaces with hyphens across project assets", "Rename dozens of files on a phone or Chromebook"],
  },

  // File wishlist tools
  "ai-pdf": {
    h1: "AI PDF Summarizer, Translator & Chat",
    intro: "Get a short, plain-language summary of any PDF, translate it into Hindi, Spanish and 25 more languages, or ask it questions like \"When is the payment due?\"",
    uses: ["Understand a long contract, policy or bill in a minute", "Read a document written in a language you don't know", "Find a date, amount or rule without reading every page"],
  },
  "video-merge": {
    h1: "Merge Videos Online",
    intro: "Join two or more video clips into one MP4 in the order you choose, even clips from different phones with different sizes. Nothing is uploaded.",
    uses: ["Combine short phone clips into one video to share", "Put an intro and an ending around your main video", "Join parts of a recording that got split"],
  },
  "file-lock": {
    h1: "Lock a File with a Password",
    intro: "Protect any file with a password using strong AES-256 encryption, right in your browser. Only someone with the password can open it again.",
    uses: ["Send ID cards, bank statements or tax papers by email more safely", "Keep private photos or documents locked on a shared computer", "Store backups in the cloud that only you can open"],
  },
  "archive-extractor": {
    h1: "Open RAR & 7z Files Online",
    intro: "Open RAR, 7z, TAR, GZ, ISO and ZIP files without installing WinRAR or 7-Zip, including password-protected archives. Files are opened on your device.",
    uses: ["Open a RAR file someone sent you on a phone or Chromebook", "Get files out of a password-protected 7z archive", "Look inside an ISO or TAR file without extra software"],
  },
  "file-splitter": {
    h1: "Split a Large File into Parts",
    intro: "Cut a big file into smaller parts that fit email, WhatsApp or upload limits, then join the parts back into the original file. Nothing is uploaded.",
    uses: ["Send a video that's too big for email in 20 MB parts", "Fit a large backup onto smaller drives", "Rebuild a file that was sent to you in .001, .002 parts"],
  },
  "whatsapp-link": {
    h1: "WhatsApp Link Generator",
    intro: "Make a wa.me click-to-chat link with a message already typed in, and a QR code that opens the chat when scanned. Free, no sign-up.",
    uses: ["Add a \"Chat on WhatsApp\" link to your Instagram bio or website", "Print a QR code for your shop counter or visiting card", "Let customers message you without saving your number"],
  },

  // Expanded Image & Media
  "image-compare": {
    h1: "Image Compare (Before & After Slider)",
    intro: "Load two images and drag an interactive split slider to inspect compression artifacts, color grading or edits side by side.",
    uses: ["Compare an original photo against its compressed version", "Review UI redesign before-and-after screenshots", "Inspect AI background removal or upscaling quality"],
  },
  "image-exif-viewer": {
    h1: "EXIF & Photo Metadata Viewer",
    intro: "Inspect camera make, model, lens, ISO, capture date and hidden GPS coordinates inside JPEG photos right in your browser.",
    uses: ["Check if a photo leaks your home GPS coordinates before posting", "Read camera and lens settings from a photograph", "Verify that EXIF metadata was properly stripped"],
  },
  "image-filters-effects": {
    h1: "Image Effects Lab",
    intro: "Apply Duotone, Pixelate, B&W Threshold, Vignette, Sepia, Grayscale and Invert effects with live canvas controls and PNG export.",
    uses: ["Create stylized duotone hero images for blogs or albums", "Pixelate graphics for retro art or privacy previews", "Add subtle dark vignettes to portrait photos"],
  },
  "svg-to-png": {
    h1: "SVG to PNG & JPG Converter",
    intro: "Convert vector SVG logos and icons into sharp 1×, 2× or 4× PNG or JPG images with transparent or custom solid backgrounds.",
    uses: ["Export a vector logo as a high-res PNG for slides or docs", "Convert SVG icons into JPGs with a crisp white background", "Render SVGs at retina resolution right in the browser"],
  },
  "audio-effects": {
    h1: "Audio Reverse, Speed & Fade Studio",
    intro: "Process audio instantaneously with the browser's Web Audio API: reverse clips, change speed, add fade-in/out, convert to mono and normalize.",
    uses: ["Reverse sound effects for video edits", "Add smooth fade-in and fade-out to voice clips", "Convert stereo recordings to normalized mono WAV"],
  },
  "metronome-tone-generator": {
    h1: "Online Tone Generator & Metronome",
    intro: "Generate pure sine, square, triangle or sawtooth test tones from 40 Hz to 4000 Hz, or practice timing with a steady BPM metronome.",
    uses: ["Test speakers, headphones and microphone frequency response", "Tune instruments with a pure 440 Hz A4 reference tone", "Keep steady tempo with an adjustable BPM metronome"],
  },
};

/** Category landing pages: /pdf-tools, /image-tools, ... */
export const CATEGORY_PAGES = {
  "pdf-tools": {
    category: "pdf",
    h1: "Free PDF Tools",
    title: "Free PDF Tools: Edit, Merge, Compress, Convert",
    intro: "Merge, split, compress, sign, unlock and convert PDFs right in your browser. Your documents are processed on your device and never uploaded.",
  },
  "image-tools": {
    category: "image",
    h1: "Free Image Tools",
    title: "Image Tools: Compress, Convert, Remove Background",
    intro: "Compress photos to an exact KB size, convert HEIC to JPG, remove backgrounds with on-device AI, crop, resize and more. Photos never leave your device.",
  },
  "video-audio-tools": {
    category: "media",
    h1: "Free Video and Audio Tools",
    title: "Video and Audio Tools: Compress, Trim, Transcribe",
    intro: "Compress and trim videos, convert MP4 to MP3, make ringtones, record your screen and transcribe audio with AI, all in your browser.",
  },
  "file-tools": {
    category: "data",
    h1: "Free File and Data Tools",
    title: "Free File Tools: Zip, Unzip, JSON to CSV, QR Codes",
    intro: "Zip and unzip files, convert JSON, CSV and Excel, check file checksums and make QR codes, without uploading anything.",
  },
  "text-tools": {
    category: "text",
    h1: "Free Text and Developer Tools",
    title: "Free Text and Developer Tools: JSON, Base64, Diff",
    intro: "Word counter, JSON formatter, JWT decoder, regex tester, SQL/YAML/XML tools, cron parser, HTML playground, cURL converter and more. Instant and private.",
  },
  "design-tools": {
    category: "design",
    h1: "Free Design and CSS Tools",
    title: "Design & CSS Tools: Gradients, Shadows, Palettes, SVG",
    intro: "CSS gradient and box-shadow builders, OKLCH color converter, palette generator, type scale, SVG optimizer, social image resizer and code-to-image studio.",
  },
  "business-tools": {
    category: "business",
    h1: "Free Business and Finance Tools",
    title: "Business & Finance Tools: Invoice PDF, GST, EMI, Margin",
    intro: "Generate clean PDF invoices and payment receipts, calculate GST/VAT, loan EMI, compound interest, profit margin and amount in words locally.",
  },
  "utility-tools": {
    category: "utilities",
    h1: "Free Calculators and Utility Tools",
    title: "Calculators & Utilities: Unit Converter, Scientific, Timezones",
    intro: "12-category unit converter, scientific expression calculator, date difference, world clock timezone converter, Pomodoro timer, BMI and base converter.",
  },
} as const;

export type CategorySlug = keyof typeof CATEGORY_PAGES;

/** Options a preset page sets before the tool loads. */
export interface ToolPreset {
  targetKb?: number;
  targetMb?: number;
  passportSize?: "35x45" | "2x2" | "50x70" | "33x48";
}

/**
 * Exact-task pages: the real tool, pre-set for one job people search for by name
 * ("compress image to 50 KB"). Each has its own copy so it isn't a thin duplicate.
 */
export interface PresetPage extends ToolSeo {
  toolId: string;
  preset: ToolPreset;
  /** One line under the H1 saying what is already set. */
  presetNote: string;
}

export const PRESET_PAGES: Record<string, PresetPage> = {
  "compress-image-to-20kb": {
    toolId: "image-compress-kb",
    preset: { targetKb: 20 },
    h1: "Compress Image to 20 KB",
    intro: "Shrink a photo or scanned signature to 20 KB or less, the limit many exam and job application forms set for signatures. It runs on your phone or computer; the image is never uploaded.",
    presetNote: "Target is set to 20 KB. Drop your image and press Process.",
    uses: ["Upload a signature to an exam or job portal", "Attach a thumbnail where the form caps the size", "Make a tiny avatar for a profile"],
  },
  "compress-image-to-10kb": {
    toolId: "image-compress-kb",
    preset: { targetKb: 10 },
    h1: "Compress Image to 10 KB",
    intro: "Get a signature or thumbnail down to 10 KB or less for forms with the tightest limits. Crop tightly first so the important part stays readable.",
    presetNote: "Target is set to 10 KB. Drop your image and press Process.",
    uses: ["Upload a signature where the limit is 10 KB", "Make a tiny thumbnail or icon", "Fit an image into a very small email or form field"],
  },
  "compress-image-to-30kb": {
    toolId: "image-compress-kb",
    preset: { targetKb: 30 },
    h1: "Compress Image to 30 KB",
    intro: "Compress a photo or signature to 30 KB or less, a common cap on application forms, keeping it as clear as that size allows.",
    presetNote: "Target is set to 30 KB. Drop your image and press Process.",
    uses: ["Upload a photo to a form capped at 30 KB", "Shrink a scanned signature", "Make a light profile picture"],
  },
  "compress-image-to-50kb": {
    toolId: "image-compress-kb",
    preset: { targetKb: 50 },
    h1: "Compress Image to 50 KB",
    intro: "Bring a photo down to 50 KB or less for government, exam and visa forms that reject anything bigger, while keeping it as sharp as the limit allows.",
    presetNote: "Target is set to 50 KB. Drop your photo and press Process.",
    uses: ["Upload a passport-style photo to an application form", "Fit a photo under an exam portal's size cap", "Send a picture over a slow connection"],
  },
  "compress-image-to-100kb": {
    toolId: "image-compress-kb",
    preset: { targetKb: 100 },
    h1: "Compress Image to 100 KB",
    intro: "Reduce a JPG or PNG to 100 KB or less: small enough for most upload forms, still clear enough to read documents and faces.",
    presetNote: "Target is set to 100 KB. Drop your image and press Process.",
    uses: ["Upload ID or address proof to a portal", "Attach photos to a support ticket", "Speed up images on a simple website"],
  },
  "compress-image-to-200kb": {
    toolId: "image-compress-kb",
    preset: { targetKb: 200 },
    h1: "Compress Image to 200 KB",
    intro: "Compress a large phone photo to 200 KB or less with good quality, for forms, listings and email where the original is too big.",
    presetNote: "Target is set to 200 KB. Drop your photo and press Process.",
    uses: ["Post product photos on a marketplace", "Email photos without hitting attachment limits", "Upload scanned documents that must stay readable"],
  },
  "compress-image-to-500kb": {
    toolId: "image-compress-kb",
    preset: { targetKb: 500 },
    h1: "Compress Image to 500 KB",
    intro: "Shrink a large photo to 500 KB or less with almost no visible change, for websites, listings and forms that refuse multi-megabyte phone photos.",
    presetNote: "Target is set to 500 KB. Drop your photo and press Process.",
    uses: ["Upload photos to a website or blog", "Post property or product photos", "Attach clear photos to an insurance or support claim"],
  },
  "compress-image-to-1mb": {
    toolId: "image-compress-kb",
    preset: { targetKb: 1024 },
    h1: "Compress Image to 1 MB",
    intro: "Bring a big phone or camera photo under 1 MB while keeping it sharp enough to print small or zoom in, for upload limits that start at 1 MB.",
    presetNote: "Target is set to 1 MB (1024 KB). Drop your photo and press Process.",
    uses: ["Upload a photo where the limit is 1 MB", "Email several photos at once", "Save space without losing visible quality"],
  },
  "compress-video-to-10mb": {
    toolId: "video-compress-mb",
    preset: { targetMb: 10 },
    h1: "Compress Video to 10 MB",
    intro: "Fit a video under 10 MB for upload forms, support tickets and chat apps with tight limits, by re-encoding it in your browser at the best quality that fits.",
    presetNote: "Target is set to 10 MB. Drop your video and press Process.",
    uses: ["Attach a short video to a form or support ticket", "Send a screen recording in chat", "Share a clip on a slow connection"],
  },
  "compress-video-to-20mb": {
    toolId: "video-compress-mb",
    preset: { targetMb: 20 },
    h1: "Compress Video to 20 MB",
    intro: "Get a video under 20 MB, Discord's upload limit without Nitro, by re-encoding it in your browser at the best quality that fits. Nothing is uploaded to a converter site.",
    presetNote: "Target is set to 20 MB. Drop your video and press Process.",
    uses: ["Share a clip on Discord without Nitro", "Post a gameplay highlight in a server", "Send a screen recording to a friend"],
  },
  "compress-video-to-25mb": {
    toolId: "video-compress-mb",
    preset: { targetMb: 25 },
    h1: "Compress Video to 25 MB",
    intro: "Shrink a video to 25 MB or less so it can be attached to an email, without uploading it to a converter site first.",
    presetNote: "Target is set to 25 MB. Drop your video and press Process.",
    uses: ["Email a video under Gmail's 25 MB attachment limit", "Upload a clip to a portal with a size cap", "Save space before sharing"],
  },
  "compress-video-to-50mb": {
    toolId: "video-compress-mb",
    preset: { targetMb: 50 },
    h1: "Compress Video to 50 MB",
    intro: "Reduce a longer video to 50 MB or less with good quality, for upload forms and chat apps that cap file size.",
    presetNote: "Target is set to 50 MB. Drop your video and press Process.",
    uses: ["Submit a video assignment with a size limit", "Share a phone video on a slow connection", "Keep a smaller copy of a long recording"],
  },
  "compress-video-to-100mb": {
    toolId: "video-compress-mb",
    preset: { targetMb: 100 },
    h1: "Compress Video to 100 MB",
    intro: "Get a long or high-resolution video under 100 MB with good quality, for upload forms, course portals and messaging apps with a 100 MB cap.",
    presetNote: "Target is set to 100 MB. Drop your video and press Process.",
    uses: ["Submit a recorded presentation or assignment", "Upload a long screen recording", "Share a 4K phone clip more easily"],
  },
  "passport-photo-35x45mm": {
    toolId: "image-passport",
    preset: { passportSize: "35x45" },
    h1: "Passport Photo 35×45 mm",
    intro: "Make a 35×45 mm passport photo, the size used for Indian passports and in the UK, EU (Schengen) and Australia, and get a printable sheet of copies.",
    presetNote: "Size is set to 35×45 mm. Drop a front-facing photo and press Process.",
    uses: ["Print passport photos at home or a photo shop", "Prepare photos for a visa application", "Make copies for ID cards and forms"],
  },
  "passport-photo-50x70mm": {
    toolId: "image-passport",
    preset: { passportSize: "50x70" },
    h1: "Canada Passport Photo 50×70 mm",
    intro: "Make a 50×70 mm photo, the size Canada uses for passport photos, and get a sheet of copies to print. Check the current Canadian rules on head size and background before printing.",
    presetNote: "Size is set to 50×70 mm. Drop a front-facing photo and press Process.",
    uses: ["Print a Canadian passport photo", "Prepare copies for a renewal", "Make photos for a citizenship application"],
  },
  "passport-photo-33x48mm": {
    toolId: "image-passport",
    preset: { passportSize: "33x48" },
    h1: "China Visa Photo 33×48 mm",
    intro: "Make a 33×48 mm photo, the size used for Chinese visa and passport applications, with a printable sheet of copies. Check the current consulate rules before printing.",
    presetNote: "Size is set to 33×48 mm. Drop a front-facing photo and press Process.",
    uses: ["Print a Chinese visa photo", "Prepare photos for a visa centre appointment", "Make copies for supporting documents"],
  },
  "passport-photo-2x2-inch": {
    toolId: "image-passport",
    preset: { passportSize: "2x2" },
    h1: "2×2 Inch Passport Photo",
    intro: "Make a 2×2 inch (51×51 mm) photo, the size for US passports and visas and for Indian visa and OCI applications, with a printable sheet.",
    presetNote: "Size is set to 2×2 inches. Drop a front-facing photo and press Process.",
    uses: ["Print a US passport or visa photo", "Prepare an OCI or Indian visa photo", "Make a square photo for an ID card"],
  },
};
