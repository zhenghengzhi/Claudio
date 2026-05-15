const { describe, it } = require('node:test');
const assert = require('node:assert');

describe('Scheduler Module', () => {
  it('initScheduler registers jobs without crashing', () => {
    const scheduler = require('../../modules/scheduler');

    scheduler.initScheduler({
      onMorningPlan: () => {},
      onMorningRadio: () => {},
      onHourlyCheck: () => {}
    });

    const jobs = scheduler.getJobs();
    assert.ok(jobs.length > 0);
  });

  it('job callback is invocable', () => {
    let called = false;
    const scheduler = require('../../modules/scheduler');

    scheduler.initScheduler({
      onMorningPlan: () => { called = true; },
      onMorningRadio: () => {},
      onHourlyCheck: () => {}
    });

    const jobs = scheduler.getJobs();
    jobs[0].callback();
    assert.ok(called);
  });

  it('getJobs returns job metadata', () => {
    const scheduler = require('../../modules/scheduler');

    scheduler.initScheduler({
      onMorningPlan: () => {},
      onMorningRadio: () => {},
      onHourlyCheck: () => {}
    });

    const jobs = scheduler.getJobs();
    for (const job of jobs) {
      assert.ok(job.name);
      assert.ok(typeof job.cancel === 'function');
      assert.ok(typeof job.callback === 'function');
    }
  });

  it('initScheduler cancels previous jobs on re-init', () => {
    const scheduler = require('../../modules/scheduler');

    scheduler.initScheduler({
      onMorningPlan: () => {},
      onMorningRadio: () => {},
      onHourlyCheck: () => {}
    });

    const firstCount = scheduler.getJobs().length;

    // Re-init with same callbacks
    scheduler.initScheduler({
      onMorningPlan: () => {},
      onMorningRadio: () => {},
      onHourlyCheck: () => {}
    });

    // Job count should be same (old ones cancelled, new ones created)
    const secondCount = scheduler.getJobs().length;
    assert.equal(firstCount, secondCount);
  });
});
