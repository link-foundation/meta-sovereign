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
