import type { VehicleDetail } from '../render/quality';
import { createDraftParts } from './carDraft';
import type { CarModelParts } from './carModelParts';

export const createSurferParts = (detail: VehicleDetail): CarModelParts => createDraftParts('surfer', detail);
