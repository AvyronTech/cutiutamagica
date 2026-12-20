"""Build product-specific, unsigned reseller/manufacturer dossiers and IP requests."""
from pathlib import Path
import json, shutil
from docx import Document
from docx.shared import Inches, Pt
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
root=Path(__file__).resolve().parents[2]
data=json.loads((root/'docs/catalog/2026-12-11/catalog-source.json').read_text())
variants={v['product_id']:v for v in data['variants']}
melodies={'kitten':'You Are My Sunshine','sunshine':'You Are My Sunshine','halloween':'This Is Halloween','hp-keeper':"Hedwig’s Theme",'got-winter':'Game of Thrones Main Title'}
finish={'kitten':'Lemn deschis, gravuri ornamentale, pisicuță și lună pe interior','sunshine':'Lemn închis, gravuri ornamentale și mesaj You Are My Sunshine','halloween':'Lemn închis, castel, dovleci, fantome și motive Halloween','hp-keeper':'Lemn închis, ornamente vegetale și ilustrație Harry Potter','got-winter':'Lemn negru, lup stilizat și texte Winter Is Coming / Game of Thrones'}
finish_en={'kitten':'Light wood, ornamental engraving, kitten and moon interior artwork','sunshine':'Dark wood, ornamental engraving and You Are My Sunshine interior message','halloween':'Dark wood, castle, pumpkins, ghosts and Halloween motifs','hp-keeper':'Dark wood, botanical ornament and Harry Potter interior artwork','got-winter':'Black wood, stylised wolf and Winter Is Coming / Game of Thrones lettering'}
out=root/'output/product-packets/2026-12-11';out.mkdir(parents=True,exist_ok=True)
def doc(title,code):
 d=Document();section=d.sections[0];section.page_width=Inches(8.5);section.page_height=Inches(11);section.top_margin=Inches(.85);section.bottom_margin=Inches(.8);section.left_margin=Inches(.85);section.right_margin=Inches(.85)
 for name in ['Normal','Title','Heading 1','Heading 2','Header','Footer','Caption']:
  style=d.styles[name];style.font.name='Times New Roman';style.font.color.rgb=None;style.font.size=Pt(12 if name=='Normal' else 17 if name=='Title' else 13 if 'Heading' in name else 10)
  style.paragraph_format.space_after=Pt(5);style.paragraph_format.line_spacing=1.05
  fonts=style.element.get_or_add_rPr().get_or_add_rFonts()
  for attribute in list(fonts.attrib):
   if 'Theme' in attribute or 'theme' in attribute:del fonts.attrib[attribute]
  fonts.set(qn('w:ascii'),'Times New Roman');fonts.set(qn('w:hAnsi'),'Times New Roman')
  from docx.shared import RGBColor
  style.font.color.rgb=RGBColor(0,0,0)
 for border in d.styles['Title'].element.xpath('./w:pPr/w:pBdr/w:bottom'):border.set(qn('w:val'),'nil')
 d.core_properties.author='Cutiuța Magică';d.core_properties.title=title;d.core_properties.subject='Draft unsigned product documentation';d.core_properties.keywords=code
 header=section.header.paragraphs[0];header.text='CUTIUȚA MAGICĂ   '+code+'   Revizia 1 / 11.12.2026'
 footer=section.footer.paragraphs[0];footer.text='Document de lucru nesemnat / Unsigned draft     '
 field=OxmlElement('w:fldSimple');field.set(qn('w:instr'),'PAGE');footer._p.append(field)
 d.add_heading(title,0)
 return d
def p(d,text): d.add_paragraph(text)
def h(d,text): d.add_heading(text,1)
def table(d,rows):
 t=d.add_table(rows=0,cols=2);t.style='Table Grid';t.autofit=False;t.columns[0].width=Inches(1.7);t.columns[1].width=Inches(5.1)
 for a,b in rows:
  cells=t.add_row().cells;cells[0].text=a;cells[1].text=b
  cells[0].width=Inches(1.7);cells[1].width=Inches(4.9)
  for cell in cells:
   for paragraph in cell.paragraphs:
    paragraph.paragraph_format.space_after=Pt(3)
    for run in paragraph.runs:run.font.size=Pt(11)
 return t
def sign(d,who):
 p(d,who);p(d,'Nume / Name: ____________________   Funcție / Title: ____________________')
 space=d.add_paragraph();space.paragraph_format.space_after=Pt(36)
 p(d,'Semnătură / Signature: ____________________   Data / Date: ____________________')
def page(d,title):d.add_page_break();h(d,title)
manifest=[]
for product in data['products']:
 slug=product['slug'];v=variants[product['id']];folder=out/slug;folder.mkdir(exist_ok=True)
 d=doc('Fișă de produs și dosar operațional',v['sku'])
 p(d,product['name'])
 p(d,'Date preluate din catalogul existent. Câmpurile furnizorului și validările tehnice rămân de completat de persoana responsabilă. Documentul nu este o declarație de conformitate și nu conferă o licență.')
 table(d,[('Model / SKU',product['name']+' / '+v['sku']),('Material / finisaj',finish[slug]),('Mecanism','Manivelă manuală, cilindru cu pini și pieptene metalic; fără baterii.'),('Melodie',melodies[slug]+'; mecanismul original păstrează melodia modelului.'),('Dimensiuni din catalog',product['dimensions_text']),('Greutate netă','De confirmat prin cântărire. Greutatea minimă de expediere a curierului nu este greutatea produsului.'),('Operator magazin','DIGITAL ECOTECH SOLUTIONS S.R.L. / cutiutamagica.eu / contact@cutiutamagica.eu')])
 h(d,'Utilizare și întreținere')
 p(d,'Așază cutiuța pe o suprafață stabilă. Ridică ușor capacul, apoi rotește manivela lent și continuu. Sunetul se produce cât timp manivela este acționată. Oprește rotirea dacă mecanismul se blochează; nu forța piesele și nu introduce obiecte între cilindru și lamele.')
 p(d,'Șterge exteriorul cu o lavetă moale și uscată. Păstrează obiectul ferit de apă, condens, foc, soare direct și șocuri. Nu aplica parfum, ulei sau spray pe mecanism ori pe imagine. Nu desface și nu regla lamelele mecanismului.')
 p(d,'Pachet de verificat la recepție: cutiuța și ambalajul standard. Nu sunt presupuse accesorii, baterii, certificat ori ambalaj premium neconfirmate. Clasificarea și vârsta trebuie susținute de evaluarea producătorului; etichetele de marketing 12+/14+ nu înlocuiesc această evaluare.')
 if slug=='hp-keeper':p(d,'Observație tehnică: imaginea de referință indică 6,4 cm lățime și 4,2 cm corp, diferit de textul catalogului. Valorile nu au fost armonizate fără dovadă; confirmarea furnizorului rămâne necesară.')
 page(d,'Anexa A - revânzător și furnizor')
 p(d,'Completată și semnată de furnizor/producător pentru modelul '+v['sku']+'. Cutiuța Magică utilizează informațiile confirmate pentru recepție, trasabilitate și listare; semnarea nu atribuie drepturi pe care semnatarul nu le deține.')
 table(d,[('Furnizor / producător','Denumire legală, adresă și e-mail: __________________________________'),('Rol și țară de origine','Producător / importator / distribuitor: __________________________'),('Operator responsabil UE','Entitate, adresă poștală și electronică, rol: ______________________'),('Lot / document achiziție','Lot, cantitate, factură/aviz, dată: _______________________________'),('Date confirmate','Dimensiuni și ordinea axelor, masă, material, finisaj: ______________'),('Identificatori oficiali','EAN/GTIN/MPN și dovada atribuirii, dacă există: ____________________'),('Drepturi și autenticitate','Documente pentru marcă, artwork, compoziție și materiale: __________'),('Siguranță și etichetă','Evaluare de risc, instrucțiuni, avertismente și rapoarte: ____________')])
 h(d,'Confirmare propusă a furnizorului')
 p(d,'Confirm, în limita calității și documentelor anexate, identitatea articolului și legătura cu lotul livrat. Specificațiile confirmate și documentele de origine corespund exemplarelor livrate. Comunic restricțiile de comercializare/promovare și persoana de contact pentru incidente sau neconformități. Dacă invoc o autorizație a altui titular, anexez lanțul de împuternicire și limitele sale.')
 p(d,'Anexe furnizate și observații: __________________________________________________\n___________________________________________________________________________')
 sign(d,'Pentru furnizor/producător, în calitatea declarată mai sus')
 page(d,'Anexa B - producție sau asamblare proprie')
 p(d,'Fișă de pregătire pentru acest model, nevalidată pentru producție. Nu afirmă că produsele cumpărate au fost fabricate de magazin. Utilizarea unei mărci proprii ori modificarea relevantă a produsului necesită stabilirea rolului și obligațiilor operatorului înainte de lansare.')
 table(d,[('Versiune produs / lot','Versiune, dată, lot și responsabil: _____________________________'),('Corp / capac / finisaj','Furnizor, material, lot și suprafețe aprobate: _____________________'),('Mecanism / melodie',melodies[slug]+'; cod componentă și dovada drepturilor: ______________'),('Imagine / decor','Fișier, versiune, autor/titular și licență: _________________________'),('Asamblare','Fixări, poziții, adezivi și instrucțiune validată: ___________________'),('Măsurători','Dimensiuni, toleranțe și greutate măsurate: _______________________')])
 h(d,'Evaluare de risc și control pe exemplar')
 p(d,'De evaluat și documentat: prinderea degetelor la capac/manivelă, acces la piese mici, muchii și așchii, fixarea mecanismului, compatibilitatea finisajelor și utilizarea previzibilă. Nu se presupun teste de laborator sau marcaje CE. Stabilește separat dacă articolul intră într-o categorie reglementată specific.')
 p(d,'Control înainte de ambalare: corp/capac fără deteriorări; fixări ferme; rotire fără blocaj; melodia corectă; imaginea și gravurile variantei; lipsa resturilor libere; etichetă model/lot și datele operatorului; instrucțiuni și ambalaj corespunzător. Rezultat și neconformități: __________________________')
 p(d,'Aprobarea producției: evaluare de risc, etichetare și drepturi completate, documente versionate și responsabil identificat. Adresele obligatorii se completează în documentele/etichetele aplicabile; aici nu este publicat sediul social al magazinului.')
 sign(d,'Responsabil tehnic / producție - de completat după verificare')
 d.add_paragraph('Repere: Regulamentul (UE) 2023/988, art. 9, 12, 13 și 19; eur-lex.europa.eu/eli/reg/2023/988. Aplicabilitatea exactă și datele lipsă se verifică înainte de utilizarea comercială.',style='Caption')
 dossier=folder/(slug+'-dosar-revanzator-producator-r1.docx');d.save(dossier)
 rights=doc('Product rights permission request',v['sku'])
 p(rights,product['name']+' / '+v['sku'])
 p(rights,'To the relevant rights holder or its authorised licensing representative: please review the identified product and complete the permissions below. This unsigned proposal is not evidence that the retailer, supplier or manufacturer already holds a licence.')
 table(rights,[('Applicant','DIGITAL ECOTECH SOLUTIONS S.R.L., trading as Cutiuța Magică; cutiutamagica.eu; contact@cutiutamagica.eu'),('Rights holder / agent','Legal name, postal address and contact: _________________________'),('Authority to sign','Capacity and chain-of-title / agency evidence: ___________________'),('Identified article',product['name']+' / '+v['sku']),('Visual elements',finish_en[slug]),('Musical work',melodies[slug]+'; composer/publisher/rights owner to be confirmed.'),('Reference material','Catalog product photographs and model revision 2026-12-11-r1. Confirm exact artwork/files in the attached schedule.')])
 h(rights,'1. Separate permissions requested')
 p(rights,'For each category, mark Granted / Not granted / Not controlled and identify the applicable right, work, lot and limitations in the schedule. A grant covers only rights actually owned or validly administered by the signer; ownership of one category does not establish ownership of another.')
 p(rights,'A. Resale of identified genuine goods, where permission is required: __________________\nB. Display of approved names/trademarks and product artwork: _____________________\nC. Catalog photographs and interactive 3D product depictions for promotion: __________\nD. Mechanical reproduction/arrangement of the composition in music-box mechanisms: ___\nE. Existing sound recordings, online audio previews and related permissions: __________\nF. Manufacture/assembly of new physical goods bearing the protected elements: ________')
 p(rights,'The requested channels are the online store, identified marketplaces and approved social/advertising accounts. Each channel, territory, term and use must be confirmed below. No automatic right to sublicence, modify artwork or claim official endorsement is requested.')
 page(rights,'2. Scope, conditions and execution')
 table(rights,[('Works / registrations','Titles, authors, marks, registration/reference IDs: _________________'),('Products / lots / quantity','Models, variants, lots, production quantity or cap: ________________'),('Territory','Countries/regions expressly covered: ___________________________'),('Channels','Website, named marketplaces, social accounts, advertising: ________'),('Term','Effective date and expiry date: ________________________________'),('Materials / approvals','Approved artwork, photographs, 3D revision, audio excerpt length: ___'),('Commercial terms','Fee/royalty basis and payment terms, if agreed: ___________________'),('Restrictions / notices','Credits, brand guidelines, prior approval and other limits: __________'),('Third-party rights','Excluded rights and additional approvals needed: _________________'),('Authority annexes','Ownership/agency evidence and attached rights schedule: __________')])
 h(rights,'3. Proposed confirmation')
 p(rights,'Subject to the completed schedule and any signed licensing agreement, the rights holder grants only the permissions expressly marked Granted. Rights not granted are reserved. Each party keeps its existing ownership. This proposal alone does not authorise production, publication, use of a recording or representation that the product is officially licensed.')
 p(rights,'Any licence becomes effective only when scope, term and commercial conditions are completed and accepted in writing by both parties, with any required third-party approvals. Governing law, dispute resolution, termination and treatment of remaining stock must be agreed in the executed licence; they are not presumed by this form.')
 signatures=rights.add_table(rows=1,cols=2)
 for cell,label in zip(signatures.rows[0].cells,['Rights holder / authorised agent','Applicant representative']):
  cell.paragraphs[0].text=label
  cell.add_paragraph('Name / Title: __________________')
  space=cell.add_paragraph();space.paragraph_format.space_after=Pt(36)
  cell.add_paragraph('Signature: ____________________')
  cell.add_paragraph('Date: ________________________')
 rights.add_paragraph('Licensing categories reference: WIPO, IP Assignment and Licensing, wipo.int/en/web/business/assignment-licensing. This form is a negotiation draft for the identified article, not a certificate or proof of ownership.',style='Caption')
 license=folder/(slug+'-rights-authorization-request-r1.docx');rights.save(license)
 manifest.append({'slug':slug,'productId':product['id'],'sku':v['sku'],'name':product['name'],'files':[str(dossier.relative_to(root)),str(license.relative_to(root))],'status':'unsigned_draft','sourceVersion':product['version']})
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2))
print(out,'10 editable unsigned documents')
