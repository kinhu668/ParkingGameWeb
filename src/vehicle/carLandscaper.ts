import type { VehicleDetail } from '../render/quality';
import { createDraftParts } from './carDraft';
import type { CarModelParts } from './carModelParts';

export const createLandscaperParts = (detail: VehicleDetail): CarModelParts => createDraftParts('landscaper', detail);
