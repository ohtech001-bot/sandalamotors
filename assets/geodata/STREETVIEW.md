# Street recording layer · streetview.json

Derived attributes from a street recording supplied by the owner of this project (28 December 2026). It adds facts that map data does not carry: facade tints, rooflines, unfinished buildings, street furniture and the driven line.

| Field | Meaning |
| --- | --- |
| `buildings` | Median facade tint for 282 footprints. `h` is a roofline estimate where the roof was visible. |
| `unfinished` | Footprints with exposed concrete at the time of filming. |
| `props` | 179 observed items such as bins, pylons, palms, speed bumps and signs. |
| `route` | The driven line, snapped to the OpenStreetMap street graph. |

Positions come from visual odometry matched to OpenStreetMap streets. Expect about 10 metres of error. The layer holds numbers only. No frame, face, number plate or shop name from the recording is stored or shipped. The recording itself stays outside the build.

No imagery or geometry was copied from Google Maps or Apple Maps, whose terms do not allow it. Street geometry remains © OpenStreetMap contributors, ODbL 1.0.
