const schedule = require('node-schedule');

let jobs = [];

function initScheduler(callbacks = {}) {
  // Cancel existing jobs
  jobs.forEach(j => j.cancel());
  jobs = [];

  // 07:00 daily planning
  if (callbacks.onMorningPlan) {
    const j = schedule.scheduleJob('0 7 * * *', async () => {
      console.log('[Scheduler] 07:00 planning');
      try { await callbacks.onMorningPlan(); } catch (e) { console.error(e); }
    });
    if (j) jobs.push({
      name: 'morning-plan',
      cancel: () => j.cancel(),
      callback: callbacks.onMorningPlan
    });
  }

  // 09:00 morning radio
  if (callbacks.onMorningRadio) {
    const j = schedule.scheduleJob('0 9 * * *', async () => {
      console.log('[Scheduler] 09:00 morning radio');
      try { await callbacks.onMorningRadio(); } catch (e) { console.error(e); }
    });
    if (j) jobs.push({
      name: 'morning-radio',
      cancel: () => j.cancel(),
      callback: callbacks.onMorningRadio
    });
  }

  // Hourly check
  if (callbacks.onHourlyCheck) {
    const j = schedule.scheduleJob('0 * * * *', async () => {
      console.log('[Scheduler] Hourly check');
      try { await callbacks.onHourlyCheck(); } catch (e) { console.error(e); }
    });
    if (j) jobs.push({
      name: 'hourly-check',
      cancel: () => j.cancel(),
      callback: callbacks.onHourlyCheck
    });
  }
}

function getJobs() { return jobs; }

module.exports = { initScheduler, getJobs };
