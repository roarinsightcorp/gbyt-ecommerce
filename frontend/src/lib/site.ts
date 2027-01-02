export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://gbytglobalink.com"
).replace(/\/$/, "");

export const SITE_NAME = "GBYT Global Links";

export const SITE_DESCRIPTION =
  "Discover thoughtfully selected stationery, books and digital publications from GBYT Global Links — made for work, learning, creativity and everyday life.";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";
