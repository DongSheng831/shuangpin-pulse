export interface KeyAudioSlice {
  /** [offsetSeconds, durationSeconds] */
  down: [number, number];
  /** [offsetSeconds, durationSeconds] */
  up: [number, number];
}

export interface SoundSpritePack {
  url: string;
  label: string;
  alpha: KeyAudioSlice[];
  space: KeyAudioSlice;
  enter: KeyAudioSlice;
  backspace: KeyAudioSlice;
}

export type ActiveSoundMode = 'mahjong' | 'clicky' | 'tactile';

export const SOUND_SPRITES: Record<ActiveSoundMode, SoundSpritePack> = {
  "mahjong": {
    "url": "/sounds/mahjong.mp3",
    "label": "EG Oreo (Thocky)",
    "alpha": [
      {
        "down": [
          0.02,
          0.072
        ],
        "up": [
          0.157,
          0.057
        ]
      },
      {
        "down": [
          0.279,
          0.0715
        ],
        "up": [
          0.4155,
          0.0565
        ]
      },
      {
        "down": [
          0.537,
          0.07
        ],
        "up": [
          0.672,
          0.055
        ]
      },
      {
        "down": [
          0.792,
          0.0685
        ],
        "up": [
          0.9255,
          0.0535
        ]
      },
      {
        "down": [
          1.044,
          0.074
        ],
        "up": [
          1.183,
          0.059
        ]
      },
      {
        "down": [
          1.307,
          0.0705
        ],
        "up": [
          1.4425,
          0.0555
        ]
      },
      {
        "down": [
          1.563,
          0.0695
        ],
        "up": [
          1.6975,
          0.0545
        ]
      },
      {
        "down": [
          1.817,
          0.075
        ],
        "up": [
          1.957,
          0.06
        ]
      },
      {
        "down": [
          2.082,
          0.068
        ],
        "up": [
          2.215,
          0.053
        ]
      },
      {
        "down": [
          2.333,
          0.067
        ],
        "up": [
          2.465,
          0.052
        ]
      },
      {
        "down": [
          2.582,
          0.0695
        ],
        "up": [
          2.7165,
          0.0545
        ]
      },
      {
        "down": [
          2.836,
          0.073
        ],
        "up": [
          2.974,
          0.058
        ]
      }
    ],
    "space": {
      "down": [
        3.097,
        0.0865
      ],
      "up": [
        3.2485,
        0.0715
      ]
    },
    "enter": {
      "down": [
        3.385,
        0.073
      ],
      "up": [
        3.523,
        0.058
      ]
    },
    "backspace": {
      "down": [
        3.646,
        0.0805
      ],
      "up": [
        3.7915,
        0.0655
      ]
    }
  },
  "clicky": {
    "url": "/sounds/clicky.mp3",
    "label": "Cherry MX Blue PBT (Clicky)",
    "alpha": [
      {
        "down": [
          0.02,
          0.1185
        ],
        "up": [
          0.2035,
          0.1035
        ]
      },
      {
        "down": [
          0.372,
          0.111
        ],
        "up": [
          0.548,
          0.096
        ]
      },
      {
        "down": [
          0.709,
          0.108
        ],
        "up": [
          0.882,
          0.093
        ]
      },
      {
        "down": [
          1.04,
          0.114
        ],
        "up": [
          1.219,
          0.099
        ]
      },
      {
        "down": [
          1.383,
          0.112
        ],
        "up": [
          1.56,
          0.097
        ]
      },
      {
        "down": [
          1.722,
          0.121
        ],
        "up": [
          1.908,
          0.106
        ]
      },
      {
        "down": [
          2.079,
          0.097
        ],
        "up": [
          2.241,
          0.082
        ]
      },
      {
        "down": [
          2.388,
          0.1005
        ],
        "up": [
          2.5535,
          0.0855
        ]
      },
      {
        "down": [
          2.704,
          0.0965
        ],
        "up": [
          2.8655,
          0.0815
        ]
      },
      {
        "down": [
          3.012,
          0.119
        ],
        "up": [
          3.196,
          0.104
        ]
      },
      {
        "down": [
          3.365,
          0.102
        ],
        "up": [
          3.532,
          0.087
        ]
      },
      {
        "down": [
          3.684,
          0.101
        ],
        "up": [
          3.85,
          0.086
        ]
      }
    ],
    "space": {
      "down": [
        4.001,
        0.13
      ],
      "up": [
        4.196,
        0.115
      ]
    },
    "enter": {
      "down": [
        4.376,
        0.117
      ],
      "up": [
        4.558,
        0.102
      ]
    },
    "backspace": {
      "down": [
        4.725,
        0.13
      ],
      "up": [
        4.92,
        0.115
      ]
    }
  },
  "tactile": {
    "url": "/sounds/tactile.mp3",
    "label": "Cherry MX Brown PBT (Tactile)",
    "alpha": [
      {
        "down": [
          0.02,
          0.09
        ],
        "up": [
          0.175,
          0.075
        ]
      },
      {
        "down": [
          0.315,
          0.11
        ],
        "up": [
          0.49,
          0.095
        ]
      },
      {
        "down": [
          0.65,
          0.1075
        ],
        "up": [
          0.8225,
          0.0925
        ]
      },
      {
        "down": [
          0.98,
          0.113
        ],
        "up": [
          1.158,
          0.098
        ]
      },
      {
        "down": [
          1.321,
          0.11
        ],
        "up": [
          1.496,
          0.095
        ]
      },
      {
        "down": [
          1.656,
          0.104
        ],
        "up": [
          1.825,
          0.089
        ]
      },
      {
        "down": [
          1.979,
          0.114
        ],
        "up": [
          2.158,
          0.099
        ]
      },
      {
        "down": [
          2.322,
          0.104
        ],
        "up": [
          2.491,
          0.089
        ]
      },
      {
        "down": [
          2.645,
          0.1085
        ],
        "up": [
          2.8185,
          0.0935
        ]
      },
      {
        "down": [
          2.977,
          0.1045
        ],
        "up": [
          3.1465,
          0.0895
        ]
      },
      {
        "down": [
          3.301,
          0.109
        ],
        "up": [
          3.475,
          0.094
        ]
      },
      {
        "down": [
          3.634,
          0.1075
        ],
        "up": [
          3.8065,
          0.0925
        ]
      }
    ],
    "space": {
      "down": [
        3.964,
        0.1265
      ],
      "up": [
        4.1555,
        0.1115
      ]
    },
    "enter": {
      "down": [
        4.332,
        0.1055
      ],
      "up": [
        4.5025,
        0.0905
      ]
    },
    "backspace": {
      "down": [
        4.658,
        0.107
      ],
      "up": [
        4.83,
        0.092
      ]
    }
  }
};
