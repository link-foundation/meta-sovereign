import { createVacancyService } from '../jobs/service.js';

export const workspaceVacancies = (store, ctx) => {
  if (!ctx.vacancies && ctx.vacanciesClosing) {
    throw Object.assign(new Error('Vacancy reading has stopped.'), {
      code: 'jobs-stopped',
      status: 503,
    });
  }
  return (ctx.vacancies ??= createVacancyService({
    store,
    storeDir: ctx.storeDir,
    ...ctx.vacancyOptions,
    application: {
      prefillLinkedForm: ctx.prefillLinkedForm,
      chatRunner: ctx.answerModel?.draft,
      ...ctx.vacancyOptions?.application,
    },
  }));
};
