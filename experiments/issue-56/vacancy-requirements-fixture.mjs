import {
  technologyFixture,
  technologyVacancies,
} from './technology-fixture.mjs';

export const requirementVacancies = () => {
  const [first, second] = technologyVacancies();
  return [
    {
      ...first,
      description:
        'The company provides documentation.\nQualifications:\n- Code review\n• CODE  REVIEW\n3 years of commercial experience\nEnglish is preferred.\nResponsibilities:\nTeam leadership.',
      status: 'applied',
      appliedAt: first.capturedAt,
    },
    {
      ...second,
      description:
        'Требования:\nCode review\nОпыт проектирования распределённых систем\nБудет плюсом:\nАнглийский язык.',
    },
  ];
};

export const requirementFixture = () =>
  technologyFixture({ vacancies: requirementVacancies() });
