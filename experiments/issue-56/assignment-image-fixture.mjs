import { readFile } from 'node:fs/promises';

export const assignmentImageText =
  'Assess the warehouse inventory process. Include a weekly audit schedule and assign responsibility for incomplete records.';
export const assignmentRussianImageText = 'Проверьте складские запасы.';
export const assignmentSecondScanText =
  'Retain the audit records for ninety days.';
export const assignmentImageFixture = new URL(
  './assignment-image-fixture.png',
  import.meta.url
);
export const assignmentPhotoFixture = new URL(
  './assignment-image-fixture.jpg',
  import.meta.url
);
export const readAssignmentImageFixture = () =>
  readFile(assignmentImageFixture);
export const readAssignmentRussianImageFixture = () =>
  readFile(new URL('./assignment-image-fixture-ru.png', import.meta.url));
export const readAssignmentPhotoFixture = () =>
  readFile(assignmentPhotoFixture);
export const readAssignmentSecondScanFixture = () =>
  readFile(new URL('./assignment-image-fixture-page-2.jpg', import.meta.url));
export const readAssignmentWebpFixture = (lossy = false) =>
  readFile(
    new URL(
      lossy
        ? './assignment-image-fixture-lossy.webp'
        : './assignment-image-fixture.webp',
      import.meta.url
    )
  );
export const readAssignmentGifFixture = () =>
  readFile(new URL('./assignment-image-fixture.gif', import.meta.url));
