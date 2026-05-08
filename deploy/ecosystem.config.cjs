##
## NET360 Preparation Platform — paste into PM2 YAML or use `pm2 start deploy/ecosystem.config.cjs --env production`
##
## Before first run:
##   sudo mkdir -p /var/www/resilience360
##   # deploy code + `npm ci --omit=dev` + copy `.env` with secrets outside git
##

module.exports = {
  apps: [
    {
      name: 'net360-api',
      cwd: '/var/www/resilience360',
      script: 'server/index.mjs',
      interpreter: 'node',
      instances: 1,
      exec_mode: 'fork',
      autorestart: true,
      max_restarts: 20,
      min_uptime: '10s',
      max_memory_restart: '850M',
      kill_timeout: 15_000,
      listen_timeout: 10_000,
      wait_ready: false,
      exp_backoff_restart_delay: 200,
      combine_logs: true,
      merge_logs: true,
      env_production: {
        NODE_ENV: 'production',
        PORT: 10000,
        R360_CMS_UPLOAD_STREAM: '1',
      },
      error_file: '/var/www/resilience360/logs/pm2-error.log',
      out_file: '/var/www/resilience360/logs/pm2-out.log',
    },
  ],
}
