"""Original factual summaries. Source links are references, not copied textbook pages."""
import json
from pathlib import Path
W=Path(__file__).resolve().parents[1]/'public/knowledge'
W.mkdir(exist_ok=True)
anc='https://openstax.org/books/world-history-volume-1/pages/5-4-vedic-india-to-the-fall-of-the-maurya-empire'
med='https://openstax.org/books/world-history-volume-2/pages/2-1-india-and-international-connections'
hist='https://www.indiainla.gov.in/page/know-your-india/'
hist2='https://india.unsc.uno/history/'
geo='https://cwc.gov.in/sites/default/files/reportwaterresourcesassessmentofindia2024_1.pdf'
clim='https://moef.gov.in/uploads/2024/01/INDIA_BUR-3.pdf'
env='https://www.moef.gov.in/uploads/2019/09/Final-SoER-2015-India-.pdf'
water='https://www.usgs.gov/water-science-school/science/groundwater-flow-and-water-cycle'
civ='https://www.sci.gov.in/constitution/'
con='https://legislative.gov.in/constitution-of-india/'
data={
'history':[
('Indus Valley civilisation','Harappa and Mohenjo-daro were major urban settlements of the Indus civilisation. Planned streets, brick buildings and elaborate drains show urban planning. Trade, craft production and agriculture supported the settlements.',hist2),
('Vedic period','Early Vedic communities are known partly through Vedic texts. Pastoral livelihoods were important, and agriculture and settled communities expanded in later centuries.',anc),
('Rise of the Maurya empire','Chandragupta Maurya established the Mauryan empire in the late fourth century BCE. The empire used officials and provincial administration to govern a large territory.',anc),
('Ashoka and Kalinga','The suffering caused by the Kalinga war led Ashoka to turn away from conquest. He encouraged dhamma, compassion and tolerance and communicated policies through inscriptions.',anc),
('Buddhism and Jainism','Buddhism and Jainism developed in ancient India. Both challenged some established religious practices and stressed ethical conduct. The Buddha taught a path to overcome suffering.',hist),
('Gupta period','The Gupta era witnessed developments in literature, mathematics, astronomy and art. Its rulers controlled substantial parts of northern India during the early centuries CE.',hist),
('Delhi Sultanate','Several dynasties ruled from Delhi between the early thirteenth and early sixteenth centuries. Their rule affected administration, architecture and cultural exchange.',hist),
('Babur and establishment of Mughal rule','Babur defeated Ibrahim Lodi at Panipat in 1526 and established Mughal rule in northern India. The empire expanded under later rulers.',med),
('Akbar and administration','Akbar expanded the Mughal empire, organized administration and included nobles from diverse backgrounds. He pursued policies of religious accommodation.',med),
('Maratha power','Maratha power developed in western India. Shivaji established a kingdom and used forts, local administration and military mobility. The Marathas later became a major political force.',med),
('Indian Ocean trade','Western Indian ports linked India to the Indian Ocean trade network. Textiles, spices and other goods were exchanged with merchants from distant regions.',med),
('European trading companies','European companies initially sought trade in India. Over time some acquired political influence by establishing settlements, gaining revenue rights and exploiting rivalries between Indian powers.',hist),
('British colonial rule','British expansion transformed Indian administration and economic life. Colonial policies focused on revenue, trade and control; Indian resistance emerged in many forms.',hist),
('Revolt of 1857','Soldiers and civilians revolted against East India Company rule in 1857. Military grievances and wider political and social discontent contributed. Crown rule replaced Company rule in 1858.',hist),
('Indian national movement','Nationalist organizations and leaders mobilized Indians against colonial rule. Methods included petitions, boycotts, civil disobedience and organized campaigns for self-government.',hist),
('Non-cooperation and civil disobedience','Gandhi promoted nonviolent resistance. Non-cooperation involved withdrawing support from colonial institutions. Civil disobedience included deliberately breaking unjust laws, as in the Salt March of 1930.',hist),
('Independence and Partition','India became independent on 15 August 1947. British India was divided into India and Pakistan. Partition brought migration and severe disruption for many communities.',hist2),
('Historical evidence','Historians compare inscriptions, coins, archaeological remains, official records and written accounts. Each source has limitations; corroboration and chronology help interpret it.',hist)
],
'geography':[
('Latitude and longitude','Latitude measures position north or south of the equator. Longitude locates places east or west of the prime meridian. These coordinates identify locations on Earth.',env),
('Indian physiographic divisions','India contains the Himalayas, Northern Plains, peninsular plateau, desert, coastal plains and islands. The differences in relief affect climate, rivers and settlement.',geo),
('Himalayas','The Himalayas form a mountain barrier in northern India. Snow and glaciers feed major rivers. The mountains influence wind patterns and rainfall.',geo),
('Northern Plains','River systems deposited alluvium across the northern plains. Fertile soil, relatively flat land and water availability support intensive agriculture and dense settlement.',geo),
('Peninsular plateau','The peninsular plateau is formed largely of old rocks. Mineral resources and rugged land cover parts of it. Several rivers drain east towards the Bay of Bengal.',geo),
('Indian coastal plains','India has coastal plains along the Arabian Sea and Bay of Bengal. Many eastern rivers build deltas where they deposit sediment near the coast.',geo),
('Indian monsoon','Land and sea heat at different rates, producing seasonal pressure changes. Moist southwesterly winds carry rain to much of India in summer. Seasonal rainfall is crucial for agriculture.',clim),
('Rain shadow','Moist air rises over a mountain, cools and produces rain on the windward side. Air descending on the leeward side is generally drier, creating a rain-shadow region.',clim),
('Climate and weather','Weather describes atmospheric conditions over a short period. Climate describes long-term patterns. Latitude, altitude, distance from the sea and relief influence climate.',clim),
('Himalayan and peninsular rivers','Many Himalayan rivers receive rain and snowmelt, while many peninsular rivers depend more strongly on seasonal rainfall. River regimes vary by catchment.',geo),
('River erosion and deposition','Flowing water removes, transports and deposits material. Deposition occurs when stream energy decreases. Sediment can build floodplains and deltas.',geo),
('Water cycle','Water evaporates from surfaces, condenses into clouds and returns as precipitation. Runoff and infiltration move water across land and into groundwater.',water),
('Groundwater','Water infiltrates soil and moves into pores and cracks in rock. Aquifers store and transmit groundwater. Excessive pumping can lower groundwater levels.',water),
('Soil conservation','Vegetation cover, contour farming, terracing and shelter belts reduce soil erosion. These methods slow the movement of water or wind and protect fertile topsoil.',env),
('Renewable resources','Solar and wind energy are replenished naturally on human timescales. Fossil fuels and many minerals form slowly and are non-renewable on those timescales.',env),
('Agriculture and irrigation','Crop growth depends on temperature, rainfall, soil and water supply. Irrigation supplements rainfall. Efficient water use and suitable crop choices conserve resources.',geo),
('Forests and biodiversity','Forests provide habitats, store carbon, protect soil and regulate water movement. Habitat loss and overexploitation threaten biodiversity.',env),
('Population and settlement','Water, fertile land, employment, transport and relief influence where people settle. Population density measures the number of people per unit area.',env),
('Floods and drought','Floods occur when water exceeds the capacity of channels or drainage systems. Drought develops when water availability remains unusually low. Management reduces vulnerability.',geo)
],
'civics':[
('Constitution of India','The Constitution establishes the framework of government and sets limits on public power. It protects rights and is the supreme legal authority.',civ),
('Democracy and elections','In a representative democracy citizens select representatives through elections. Free and fair elections and political accountability allow citizens to participate in government.',civ),
('Fundamental rights','Fundamental rights protect people from certain abuses of state power. They include equality, freedoms and religious liberty. Courts can enforce constitutional rights.',civ),
('Rule of law','Public authorities and individuals are subject to law. Equality before the law helps prevent arbitrary treatment. Independent courts can review unlawful actions.',civ),
('Separation of powers','Legislatures make laws, executives implement them and courts interpret laws and resolve disputes. Their distinct responsibilities provide checks on power.',civ),
('Federalism','Federalism divides governmental powers between the Union and States according to the Constitution. Some powers are shared. Local bodies exercise powers granted by law.',civ),
('Parliament','Parliament consists of the President and the two Houses, the Lok Sabha and Rajya Sabha. It makes laws, debates policy and examines government expenditure.',con),
('Executive','The Union executive includes the President and the Council of Ministers headed by the Prime Minister. The Council of Ministers is collectively responsible to the Lok Sabha.',con),
('Independent judiciary','Courts interpret the Constitution and law. Judicial independence helps ensure impartial decisions. Judicial review can invalidate actions inconsistent with constitutional requirements.',civ),
('Secularism','A secular state recognizes freedom of conscience and religion. It is not governed by a single religious doctrine. Constitutional guarantees protect religious freedom.',civ),
('Panchayati Raj','Panchayats are rural local self-government institutions. Elected local bodies address local needs and may exercise responsibilities devolved by State laws.',con),
('Municipal governance','Municipal institutions govern urban local areas. They may handle sanitation, roads, water supply and other local services under State law.',con),
('Equality and discrimination','Equality before the law and equal protection of laws are constitutional principles. The Constitution also prohibits specified forms of discrimination.',civ),
('Directive principles','Directive Principles guide the State in pursuing social and economic wellbeing. They are not directly enforceable in courts in the way fundamental rights are.',con),
('Fundamental duties','The Constitution identifies civic duties, including respect for constitutional ideals, protection of public property and care for the natural environment.',con),
('Universal adult suffrage','Adult citizens who meet legal eligibility requirements can vote without distinctions such as religion or caste. Voting provides a way to choose representatives.',con),
('Accountability and public debate','Elected representatives and public institutions are accountable through elections, lawful oversight and public scrutiny. Debate and access to information help citizens assess government decisions.',civ)
]}
for subject,topics in data.items():
 records=[dict(id=f'{subject[:2]}-{i+1:03}',subject=subject,title=title,text=text,source=url,license='Original factual summary; reference link only',origin='PAPERCHECK authored pilot notes') for i,(title,text,url) in enumerate(topics)]
 (W/f'{subject}.json').write_text(json.dumps(records,indent=2))
print({s:len(v) for s,v in data.items()})
