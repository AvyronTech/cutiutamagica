from pathlib import Path
import json
root=Path(__file__).resolve().parents[2]
data=json.loads((root/'docs/catalog/2026-12-11/catalog-source.json').read_text())
melodies={'kitten':('Melodie: You Are My Sunshine, în mecanismul original.','Melody: You Are My Sunshine, in the original mechanism.'),'sunshine':('Melodie: You Are My Sunshine, în mecanismul original.','Melody: You Are My Sunshine, in the original mechanism.'),'halloween':('Melodie: tema de Halloween, în mecanismul original.','Melody: the Halloween theme, in the original mechanism.'),'hp-keeper':("Melodie: Hedwig’s Theme, în mecanismul original.","Melody: Hedwig’s Theme, in the original mechanism."),'got-winter':('Melodie: tema principală Game of Thrones, în mecanismul original.','Melody: the Game of Thrones main theme, in the original mechanism.')}
common=[('Pornește prin rotirea lentă și continuă a manivelei; nu necesită baterii.','Turn the handle slowly and steadily to play; no batteries required.'),('Îngrijire: lavetă moale și uscată; protejează lemnul și mecanismul de apă, căldură și șocuri.','Care: use a soft, dry cloth; protect the wood and mechanism from water, heat and impacts.'),('Nu forța manivela și nu introduce obiecte între cilindru și lamelele metalice.','Do not force the handle or insert objects between the cylinder and metal tines.'),('Decorurile de ambient din fotografii nu fac parte din cutiuța muzicală.','Background decorations in the photographs are not part of the music box.')]
messages=json.loads((root/'src/i18n/en.json').read_text())
newstrings={
'Reîncearcă 3D':'Try 3D again','Se încarcă modelul 3D…':'Loading the 3D model…','Controale model 3D':'3D model controls','Rotește spre stânga':'Rotate left','Rotește spre dreapta':'Rotate right','Apropie modelul':'Zoom in','Depărtează modelul':'Zoom out','Resetează perspectiva':'Reset view','Modelul 3D nu poate fi încărcat. Fotografiile rămân disponibile.':'The 3D model could not be loaded. Product photographs are still available.','Se încarcă previzualizarea…':'Loading preview…',' Model 3D interactiv · rotește și explorează detaliile':' Interactive 3D model · rotate and explore the details'}
messages.update(newstrings)
lines=['-- Append verified usage and care only. Preserve identifiers, prices, supplier fields and rights states.']
changes=[]
for product in data['products']:
 pairs=[melodies[product['slug']],*common]
 for ro,en in pairs:
  messages[ro]=en
  q=lambda x:"'"+x.replace("'","''")+"'"
  lines.append(f"UPDATE products SET details_json=json_insert(COALESCE(details_json,'[]'),'$[#]',{q(ro)}),version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id={q(product['id'])} AND NOT EXISTS(SELECT 1 FROM json_each(COALESCE(details_json,'[]')) WHERE value={q(ro)});")
 changes.append({'productId':product['id'],'slug':product['slug'],'appendDetails':[p[0] for p in pairs],'preserve':['name','slug','dimensions_text','weight_g','sku','ean_gtin','mpn','rights_status','prices','inventory']})
lines.append("UPDATE schema_metadata SET value='113',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE key='schema_version';")
(root/'cloudflare/d1/migrations/0113_product_usage_care_details.sql').write_text('\n'.join(lines)+'\n')
(root/'src/i18n/en.json').write_text(json.dumps(messages,ensure_ascii=False,indent=2)+'\n')
(root/'docs/catalog/2026-12-11/completion-plan.json').write_text(json.dumps(changes,ensure_ascii=False,indent=2)+'\n')
