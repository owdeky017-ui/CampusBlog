const EventEmitter = require('events');
const db = require('../db');

// Observer pattern: routes emit security events without coupling directly to audit_log SQL
class SecurityAuditBus extends EventEmitter {}
const auditBus = new SecurityAuditBus();

auditBus.on('security', ({ eventType, userId, ipAddress, detail }) => {
  const sql = 'INSERT INTO audit_log (event_type, user_id, ip_address, detail) VALUES (?, ?, ?, ?)';
  db.run(sql, [eventType, userId || null, ipAddress || 'unknown', detail || ''], (err) => {
    if (err) {
      console.error('[audit] failed to write log:', err.message);
    }
  });
});

function logSecurityEvent(eventType, req, detail) {
  const userId = req.session && req.session.user ? req.session.user.id : null;
  const ipAddress = req.ip || 'unknown';
  auditBus.emit('security', { eventType, userId, ipAddress, detail });
}

module.exports = { auditBus, logSecurityEvent };