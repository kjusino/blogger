import { Pack } from '../engine/types';
import { deepLearning } from './deepLearning';

// Every course pack. A new subject is a new file here, not a new app.
export const PACKS: Pack[] = [deepLearning];

export const packById = (id: string | undefined) => PACKS.find((p) => p.id === id);
