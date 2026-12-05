import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const permission = 'android.permission.ACCESS_LOCAL_NETWORK';
const registration = 'registerPlugin(NearbyServersPlugin.class);';

export const installAndroidNearbyServers = async (directory, appId) => {
  if (
    typeof appId !== 'string' ||
    !/^[a-zA-Z][a-zA-Z0-9_]*(?:\.[a-zA-Z][a-zA-Z0-9_]*)+$/.test(appId)
  ) {
    throw new Error('Invalid Android application identifier');
  }
  const main = path.join(directory, 'app', 'src', 'main');
  const java = path.join(main, 'java', ...appId.split('.'));
  const activityPath = path.join(java, 'MainActivity.java');
  const activity = await readFile(activityPath, 'utf8').catch((error) => {
    if (error.code === 'ENOENT') {
      return null;
    }
    throw error;
  });
  const create = /^([\t ]*)super\.onCreate\(savedInstanceState\);/m;
  if (!activity || !create.test(activity)) {
    return false;
  }
  const registered = activity.includes(registration)
    ? activity
    : activity.replace(
        create,
        (line, indent) => `${indent}${registration}\n${line}`
      );
  const manifestPath = path.join(main, 'AndroidManifest.xml');
  const manifest = await readFile(manifestPath, 'utf8');
  if (!manifest.includes('</manifest>')) {
    throw new Error(
      'Cannot configure nearby server discovery in AndroidManifest.xml'
    );
  }
  const permitted =
    manifest.includes(`"${permission}"`) || manifest.includes(`'${permission}'`)
      ? manifest
      : manifest.replace(
          '</manifest>',
          `    <uses-permission android:name="${permission}" />\n</manifest>`
        );
  const template = await readFile(
    new URL('../mobile-build/NearbyServersPlugin.java', import.meta.url),
    'utf8'
  );
  const plugin = template.replace(
    /^package com\.getcapacitor\.myapp;/,
    `package ${appId};`
  );
  await Promise.all([
    writeFile(manifestPath, permitted),
    writeFile(path.join(java, 'NearbyServersPlugin.java'), plugin),
    writeFile(activityPath, registered),
  ]);
  return true;
};
