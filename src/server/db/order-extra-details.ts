/** Safe, persisted selection metadata for order details. No customer artwork or private instructions. */
export const orderExtraDetailsFields = `
  'serviceId', CASE WHEN i.service_offering_id IN ('studio-fragrance','studio-wrap','extra-priority','extra-body','extra-mechanism','magic-personalised-card') THEN i.service_offering_id END,
  'extraUnits', json(CASE
    WHEN i.service_offering_id='studio-fragrance' AND json_type(i.personalization_json,'$.fragranceUnits')='array' THEN json_extract(i.personalization_json,'$.fragranceUnits')
    WHEN i.service_offering_id IN ('studio-wrap','extra-body','extra-mechanism','magic-personalised-card') AND json_type(i.personalization_json,'$.extraMagic.units')='array' THEN json_extract(i.personalization_json,'$.extraMagic.units')
  END)`;
