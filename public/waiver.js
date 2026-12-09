// Canonical waiver content. Shared by the browser (to render it) and the API
// (to store exactly what was shown, with a hash). Changing any wording here
// changes WAIVER_HASH automatically; bump WAIVER_VERSION when you do.
export const WAIVER_VERSION = '2026-12-09.3';

export const FARM = {
  name: 'Suncrest Ridge Farm',
  legalName: 'Suncrest Ridge Farm LLC',
  place: 'Goshen, New York',
};

export const NOTICE =
  'Please read carefully before signing. This waiver gives up legal rights, including the right to sue for injuries caused by the negligence of Suncrest Ridge Farm LLC and the others named below.';

export const RULES = [
  'Follow the instructions of farm staff at all times, and all ATV, firearm and other laws, including age limits.',
  'Wear a helmet and eye protection on every ATV and UTV, and use seat belts where fitted.',
  'Children under 10 may not drive an ATV here. Children aged 10 to 15 may drive one only if New York law allows it, which includes holding a state-approved ATV safety certificate, and only with an adult supervising them.',
  'Do not bring a firearm or ammunition onto the property unless Suncrest Ridge Farm has given you permission. Wear eye and ear protection at the shooting range and keep guns pointed downrange.',
  'Handle a handgun only if you hold a valid New York pistol permit or a legal exemption applies.',
  'No alcohol or drugs before or during riding, shooting or swimming.',
  'Horseback riding: wear a helmet and boots with a heel. Do not approach, feed or walk behind a horse without permission.',
  "Pool: there is no lifeguard. Swim only if you are able to, never alone, and do not run, dive or bring glass into the pool area. Parents must stay within arm's reach of young children and non-swimmers.",
  'Fishing ponds: there is no lifeguard. Pond banks can be steep, soft or slippery and the water can be deep and cold. Do not swim or wade in the ponds. Handle hooks, knives and fishing gear with care, and follow any fishing laws that apply. Children must stay with an adult at all times near the ponds.',
  'Walking the property: stay in areas that staff have opened to guests. The land has ditches, holes, uneven ground and barbed wire fences, and some may be hidden by grass or brush. Wear sturdy shoes, watch your step, keep children close and do not climb or cross fences.',
  'Children may ride, shoot, swim, fish or take part only as the law allows, with permission and adult supervision.',
];

// Each clause: { n, title, text, emphasis? } — emphasis is shown in bold capitals.
export const RELEASE = [
  { n: 1, title: 'Activities', text: 'I choose to visit Suncrest Ridge Farm and to take part in activities there, including ATV and UTV riding or riding as a passenger, shooting, horseback riding, being near horses, swimming or using the pool and pool area, fishing at or being near the ponds, and walking around the property. My participation is voluntary.' },
  { n: 2, title: 'Risks and assumption of risk', text: 'I understand these activities carry risks of serious injury, paralysis, drowning, death and property damage, including from rollovers, collisions, falls, rough ground, equipment failure, gunfire, ricochets, hearing or eye injury, horses that kick, bite, bolt, buck or rear, slippery surfaces, water depth, the absence of a lifeguard, fishing hooks and gear, steep, soft or slippery pond banks, deep or cold water, ditches, holes, uneven ground, barbed wire and other fencing, hazards hidden by grass or brush, and the actions of others. Some risks cannot be removed without changing what makes these activities enjoyable. I know about these risks, I understand them, and I voluntarily assume all of them, both known and unknown, and accept responsibility for my own safety.' },
  { n: 3, title: 'Release', text: 'I release and discharge Suncrest Ridge Farm LLC and its members, managers, owners, employees, agents, volunteers and contractors, and anyone who owns or leases the property (the "Released Parties"), from all claims, demands and liability for injury, illness, death, or loss or damage to my property, arising out of my visit or these activities.',
    emphasis: 'THIS RELEASE INCLUDES CLAIMS CAUSED BY THE NEGLIGENCE OF THE RELEASED PARTIES. I UNDERSTAND THAT I AM GIVING UP MY RIGHT TO SUE THEM FOR THEIR NEGLIGENCE.',
    after: 'I agree not to bring such a claim, and this release also binds my heirs, estate and anyone claiming through me.' },
  { n: 4, title: 'What this does not cover', text: 'This release does not apply to gross negligence or intentional misconduct, or to anything the law does not allow to be waived.' },
  { n: 5, title: 'My responsibilities', text: "I will follow the farm rules and staff instructions. I am physically able to take part. I am responsible for injury or damage that I cause to other people or to property. If I, or anyone on my behalf, brings a claim that this release covers, I will pay the Released Parties' reasonable legal costs in defending it." },
  { n: 6, title: 'Medical care', text: 'I consent to emergency medical care and transport and am responsible for the cost.' },
  { n: 7, title: 'Electronic signing', text: "I agree to sign this waiver electronically, under New York's Electronic Signatures and Records Act, and that my electronic signature has the same effect as a handwritten signature. I may ask to sign a paper copy instead. I can save or print a copy of this signed waiver when I finish, and I may ask the farm for a copy at any time." },
  { n: 8, title: 'General terms', text: 'New York law governs this waiver, and any case will be brought in the courts of Orange County, New York. If a part of this waiver is found invalid or unenforceable, including the release in section 3 under New York General Obligations Law section 5-326, the rest stays in effect, including my assumption of risk in section 2. This is the whole agreement about these risks.' },
];

export const CHILD_CONSENT =
  'If I list a child, I confirm I am their parent or legal guardian, I understand the risks, I give permission for them to take part, I will supervise them at all times, including closely around horses, the pool, the ponds, fences and any water, I consent to their emergency medical care, and I agree to the release and responsibilities above on my own behalf as their parent or guardian.';

export const PRIVACY =
  'Privacy: we collect your name, date of birth, phone, email, emergency contact, the children you list, your signature, and the time, IP address and device you sign from. We use it only to keep a record of this waiver and to reach you or your emergency contact if needed. We keep it secure, do not sell or share it except as the law requires, and keep it for as long as a claim could be brought.';

export const ATTEST_AGREE =
  'I am 18 or older. I have read and understand this waiver, including that I am giving up legal rights and the right to sue for negligence. I agree to it voluntarily.';

export const ATTEST_ESIGN =
  'I agree to sign electronically, and that my electronic signature counts as my written signature.';

/** The full waiver as plain text — this exact string is stored with each signature. */
export function waiverText() {
  return [
    `${FARM.name} guest waiver, ${FARM.place} (version ${WAIVER_VERSION})`,
    '',
    NOTICE,
    '',
    'FARM RULES',
    ...RULES.map((r) => `- ${r}`),
    '',
    'RELEASE OF LIABILITY AND ASSUMPTION OF RISK',
    ...RELEASE.map((c) =>
      [`${c.n}. ${c.title}. ${c.text}`, c.emphasis, c.after].filter(Boolean).join(' ')
    ),
    '',
    'CHILDREN',
    CHILD_CONSENT,
    '',
    'PRIVACY',
    PRIVACY,
    '',
    'SIGNER ATTESTATIONS',
    `[x] ${ATTEST_AGREE}`,
    `[x] ${ATTEST_ESIGN}`,
  ].join('\n');
}
