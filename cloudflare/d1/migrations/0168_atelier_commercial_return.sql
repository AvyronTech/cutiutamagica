-- Activate only the reviewed draft against its unchanged source. Leave older order snapshots alone.
UPDATE policy_versions AS current_policy SET status='retired'
WHERE policy_type='returns' AND locale='ro-RO' AND status='active'
 AND EXISTS (
   SELECT 1 FROM policy_versions d WHERE d.id='workshop-return-benefit-v2'
   AND d.version='atelier-3-v2' AND d.status='draft' AND d.policy_type='returns' AND d.locale='ro-RO'
   AND d.title=current_policy.title AND d.legal_basis_json=current_policy.legal_basis_json
   AND d.content_json=json_set(current_policy.content_json,'$.sourceVersion',current_policy.version,
     '$.workshopBenefit','Pentru cutiuțele realizate după specificațiile tale sau personalizate în mod clar, magazinul oferă un retur comercial fără motiv. Trimite cererea în 3 zile calendaristice de la primire. Drepturile legale privind conformitatea produsului se păstrează.')
 );
UPDATE policy_versions SET status='active',reviewed_by='Administrator · aprobare explicită 0168',
 reviewed_at=CURRENT_TIMESTAMP,effective_at=CURRENT_TIMESTAMP
WHERE id='workshop-return-benefit-v2' AND version='atelier-3-v2' AND status='draft' AND changes()=1;
INSERT INTO audit_log(id,actor_label,action,entity_type,entity_id,after_json)
SELECT 'atelier-return-0168',reviewed_by,'workshop.approveReturns','policy_version',id,
 json_object('version',version,'sourceVersion',json_extract(content_json,'$.sourceVersion'),'effectiveAt',effective_at)
FROM policy_versions WHERE id='workshop-return-benefit-v2' AND status='active' AND changes()=1
ON CONFLICT(id) DO NOTHING;
UPDATE schema_metadata SET value='168',updated_at=CURRENT_TIMESTAMP WHERE key='schema_version';
