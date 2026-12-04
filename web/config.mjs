export default {
  "title": "Maple Hosting Index",
  "intro": "Compare the networks behind ranked .ca names, universities and public services. Inspect DNS answers and see which addresses, networks and country estimates changed.",
  "eyebrow": "CANADIAN DOMAINS / NETWORK OBSERVATIONS",
  "accent": "#41614c",
  "tint": "#e4eee7",
  "method": [
    "The Tranco group takes the first configured number of .ca names from the top 100,000 entries in a dated ranking. Separate editorial groups include selected Canadian institutions and service hostnames. A name can belong to several groups. These selections cannot represent all Canadian websites or establish ownership.",
    "Google DNS supplies A and AAAA answers with EDNS client subnet disabled. We classify the public addresses returned for that exact name. We do not follow redirects or test website reachability. An incomplete DNS response or missing country estimate puts the name in the unknown group.",
    "RIPE RIS supplies origin network numbers. DB-IP Country Lite estimates a country for each address. Anycast, shared infrastructure, a CDN or a different resolver can produce different results. These estimates cannot establish where servers, customers or stored data are located.",
    "Changes compare sets of public addresses, known ASNs and estimated countries between two observations. Missing information or a revised database can change those sets. A new sample entry may already have existed for years."
  ],
  "id": "maplehosting",
  "explorer-title": "Where do .ca names resolve?",
  "cadence": "Monthly automated collection. Source dates and capture dates are shown separately.",
  "facets": [
    {
      "key": "groups",
      "label": "Sample group"
    },
    {
      "key": "country_group",
      "label": "Address geography"
    },
    {
      "key": "countries",
      "label": "Estimated country code"
    },
    {
      "key": "networks",
      "label": "Origin network"
    },
    {
      "key": "ipv6",
      "label": "IPv6 answer"
    },
    {
      "key": "origins",
      "label": "Number of known origins"
    },
    {
      "key": "changes",
      "label": "Change since comparison"
    }
  ],
  "columns": [
    {
      "key": "domain",
      "label": "Name"
    },
    {
      "key": "rank",
      "label": "Global rank"
    },
    {
      "key": "country_group",
      "label": "Geography"
    },
    {
      "key": "networks",
      "label": "Origin networks"
    },
    {
      "key": "ipv6",
      "label": "IPv6"
    },
    {
      "key": "changes",
      "label": "Compared with earlier capture"
    }
  ],
  "related": [
    {
      "label": "Hosted Where",
      "url": "https://coolcode.ca/hosted-where/"
    },
    {
      "label": "ASN Canada",
      "url": "https://coolcode.ca/asn-canada/"
    },
    {
      "label": "Boomerang Meter",
      "url": "https://coolcode.ca/boomerang-meter/"
    }
  ]
};
