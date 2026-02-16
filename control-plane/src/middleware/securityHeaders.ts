import { secureHeaders } from 'hono/secure-headers';

/**
 * Security headers middleware
 * Applies recommended security headers to all responses
 */
export const securityHeadersMiddleware = secureHeaders({
  // Strict Transport Security - force HTTPS for 1 year
  strictTransportSecurity: 'max-age=31536000; includeSubDomains; preload',

  // Prevent MIME type sniffing
  xContentTypeOptions: 'nosniff',

  // Prevent clickjacking
  xFrameOptions: 'DENY',

  // XSS protection (legacy but still useful)
  xXssProtection: '1; mode=block',

  // Referrer policy - send referrer only to same origin
  referrerPolicy: 'strict-origin-when-cross-origin',

  // Content Security Policy
  contentSecurityPolicy: {
    defaultSrc: ["'self'"],
    scriptSrc: ["'self'"],
    styleSrc: ["'self'", "'unsafe-inline'"], // Allow inline styles for error pages
    imgSrc: ["'self'", 'data:', 'https:'],
    fontSrc: ["'self'"],
    connectSrc: ["'self'", 'https://api.snipara.com', 'https://api.stripe.com'],
    frameSrc: ["'none'"],
    objectSrc: ["'none'"],
    baseUri: ["'self'"],
    formAction: ["'self'"],
    frameAncestors: ["'none'"],
    upgradeInsecureRequests: [],
  },

  // Permissions Policy - disable unnecessary browser features
  permissionsPolicy: {
    accelerometer: [],
    camera: [],
    geolocation: [],
    gyroscope: [],
    magnetometer: [],
    microphone: [],
    payment: [],
    usb: [],
  },
});
