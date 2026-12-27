import type { VehicleDetail } from '../render/quality';
import { createDraftParts } from './carDraft';
import type { CarModelParts } from './carModelParts';

export const createCamperParts = (detail: VehicleDetail): CarModelParts => createDraftParts('camper', detail);
