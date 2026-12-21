// Every user sees the same calendar day, whatever their device timezone.
const timeZone = "Asia/Jakarta";
const locale = "en-GB";

const dateFormat = new Intl.DateTimeFormat(locale, {
  timeZone,
  dateStyle: "medium",
});
const dateTimeFormat = new Intl.DateTimeFormat(locale, {
  timeZone,
  dateStyle: "medium",
  timeStyle: "short",
});

const fileStampFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone,
  dateStyle: "short",
  timeStyle: "medium",
});

/** ISO timestamp from the API -> "27 Nov 2026". */
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

/** ISO timestamp from the API -> "27 Nov 2026, 14:05". */
export const formatDateTime = (iso: string) => dateTimeFormat.format(new Date(iso));

/** ISO timestamp -> "20261127-140509", compact and safe in file names. */
export const formatFileTimestamp = (iso: string) => fileStampFormat.format(new Date(iso)).replace(/[-:]/g, "").replace(" ", "-");
