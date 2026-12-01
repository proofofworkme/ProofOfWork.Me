/** Source compiler fixture only: never execute any generated native operation. */
import {readFileSync} from 'node:fs';
import {renderProductionOperations} from '../activation/render.mjs';
import {renderOperations} from '../producer-writer/render.mjs';
const v=JSON.parse(readFileSync(0,'utf8'));const review={...v.review,sourceManifestBytes:Buffer.from(v.review.sourceManifestBase64,'base64')};delete review.sourceManifestBase64;
const production=renderProductionOperations(v.evidence,review),held=renderOperations(v.evidence,review);
process.stdout.write(JSON.stringify({production,held}));
