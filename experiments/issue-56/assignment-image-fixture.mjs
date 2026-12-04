import { readFile } from 'node:fs/promises';

export const assignmentImageText =
  'Assess the warehouse inventory process. Include a weekly audit schedule and assign responsibility for incomplete records.';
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
export const readAssignmentPhotoFixture = () =>
  readFile(assignmentPhotoFixture);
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
