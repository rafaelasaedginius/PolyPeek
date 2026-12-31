import { ACCEPTED_FILE_EXTENSIONS } from '../core';

export const FILE_INPUT_ACCEPT = ACCEPTED_FILE_EXTENSIONS.map((ext) => `.${ext}`).join(',');
