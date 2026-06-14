export const api = {
  applications: {
    getAll: 'applications:getAll' as any,
    updateStatus: 'applications:updateStatus' as any,
    getJobIds: 'applications:getJobIds' as any,
    save: 'applications:save' as any,
  },
  resumes: {
    save: 'resumes:save' as any,
  },
  jobs: {
    getMatchResults: 'jobs:getMatchResults' as any,
    getSavedIds: 'jobs:getSavedIds' as any,
    saveJob: 'jobs:saveJob' as any,
    unsaveJob: 'jobs:unsaveJob' as any,
  }
}
