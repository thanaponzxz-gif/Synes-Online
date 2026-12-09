# forest-ref-A: warning-ring readability on the same pixels (B0 vs level)

mask core = line-axis pixels, alpha >= .8 (team A's method); mask all = diff >= 40 within 70 of the hex (soft edge included). p05 / n on the pixels in the mask in both frames.

| mask | tier-orient | scene | colour | level | n same | lost | added | contrast p05 B0 -> lvl | dRGB p05 B0 -> lvl | verdict (failed) |
|---|---|---|---|---|---|---|---|---|---|---|
| all | low-land | blend-warn | orange | A1 | 1817 | 22 | 3 | 1.016 -> 1.011 | 78.454 -> 79.906 | CHECK (contrastVsBase, contrast3, lost0) |
| all | low-land | blend-warn | orange | A2 | 1817 | 22 | 11 | 1.016 -> 1.011 | 78.454 -> 79.906 | CHECK (contrastVsBase, contrast3, lost0) |
| all | low-land | blend-warn | orange | A3 | 1817 | 22 | 11 | 1.016 -> 1.011 | 78.454 -> 79.906 | CHECK (contrastVsBase, contrast3, lost0) |
| all | low-land | blend-warn | orange | A4 | 1817 | 22 | 11 | 1.016 -> 1.011 | 78.454 -> 79.906 | CHECK (contrastVsBase, contrast3, lost0) |
| all | low-land | boss | orange | A1 | 2945 | 0 | 0 | 2.632 -> 2.632 | 151.908 -> 151.908 | CHECK (contrast3) |
| all | low-land | boss | orange | A2 | 2945 | 0 | 0 | 2.632 -> 2.632 | 151.908 -> 152.02 | CHECK (contrast3) |
| all | low-land | boss | orange | A3 | 2945 | 0 | 0 | 2.632 -> 2.632 | 151.908 -> 152.02 | CHECK (contrast3) |
| all | low-land | boss | orange | A4 | 2945 | 0 | 0 | 2.632 -> 2.632 | 151.908 -> 152.02 | CHECK (contrast3) |
| all | low-land | warn-o | orange | A1 | 2028 | 69 | 5 | 1.013 -> 1.012 | 57.044 -> 59.135 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-land | warn-o | orange | A2 | 2027 | 70 | 47 | 1.013 -> 1.011 | 57.28 -> 59.135 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-land | warn-o | orange | A3 | 2027 | 70 | 47 | 1.013 -> 1.011 | 57.28 -> 59.135 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-land | warn-o | orange | A4 | 2027 | 70 | 47 | 1.013 -> 1.011 | 57.28 -> 59.135 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-land | warn-r | orange | A1 | 13 | 0 | 1 | 1.051 -> 1.079 | 41.122 -> 42.367 | CHECK (contrast3, dRGB60) |
| all | low-land | warn-r | orange | A2 | 10 | 3 | 0 | 1.051 -> 1.079 | 41.122 -> 42.367 | CHECK (contrast3, dRGB60, lost0) |
| all | low-land | warn-r | orange | A3 | 10 | 3 | 0 | 1.051 -> 1.079 | 41.122 -> 42.367 | CHECK (contrast3, dRGB60, lost0) |
| all | low-land | warn-r | orange | A4 | 10 | 3 | 0 | 1.051 -> 1.079 | 41.122 -> 42.367 | CHECK (contrast3, dRGB60, lost0) |
| all | low-land | warn-r | red | A1 | 1881 | 67 | 3 | 1.028 -> 1.043 | 73.164 -> 77.775 | CHECK (contrast3, lost0) |
| all | low-land | warn-r | red | A2 | 1888 | 60 | 38 | 1.028 -> 1.042 | 73.007 -> 77.11 | CHECK (contrast3, lost0) |
| all | low-land | warn-r | red | A3 | 1888 | 60 | 36 | 1.028 -> 1.042 | 73.007 -> 77.214 | CHECK (contrast3, lost0) |
| all | low-land | warn-r | red | A4 | 1888 | 60 | 36 | 1.028 -> 1.042 | 73.007 -> 77.214 | CHECK (contrast3, lost0) |
| all | low-land | warn-ult | orange | A1 | 17 | 0 | 0 | 1.008 -> 1.028 | 40.645 -> 40.719 | CHECK (contrast3, dRGB60) |
| all | low-land | warn-ult | orange | A2 | 13 | 4 | 0 | 1.008 -> 1.028 | 40.645 -> 40.657 | CHECK (contrast3, dRGB60, lost0) |
| all | low-land | warn-ult | orange | A3 | 13 | 4 | 0 | 1.008 -> 1.028 | 40.645 -> 40.657 | CHECK (contrast3, dRGB60, lost0) |
| all | low-land | warn-ult | orange | A4 | 13 | 4 | 0 | 1.008 -> 1.028 | 40.645 -> 40.657 | CHECK (contrast3, dRGB60, lost0) |
| all | low-land | warn-ult | red | A1 | 1972 | 64 | 6 | 1.024 -> 1.053 | 71.428 -> 76.896 | CHECK (contrast3, lost0) |
| all | low-land | warn-ult | red | A2 | 1969 | 67 | 21 | 1.024 -> 1.047 | 71.4 -> 76.039 | CHECK (contrast3, lost0) |
| all | low-land | warn-ult | red | A3 | 1969 | 67 | 21 | 1.024 -> 1.047 | 71.4 -> 76.039 | CHECK (contrast3, lost0) |
| all | low-land | warn-ult | red | A4 | 1969 | 67 | 21 | 1.024 -> 1.047 | 71.4 -> 76.039 | CHECK (contrast3, lost0) |
| all | low-port | blend-warn | orange | A1 | 2257 | 32 | 6 | 1.009 -> 1.007 | 82.831 -> 84.504 | CHECK (contrastVsBase, contrast3, lost0) |
| all | low-port | blend-warn | orange | A2 | 2257 | 32 | 12 | 1.009 -> 1.007 | 82.831 -> 84.504 | CHECK (contrastVsBase, contrast3, lost0) |
| all | low-port | blend-warn | orange | A3 | 2257 | 32 | 12 | 1.009 -> 1.007 | 82.831 -> 84.504 | CHECK (contrastVsBase, contrast3, lost0) |
| all | low-port | blend-warn | orange | A4 | 2257 | 32 | 12 | 1.009 -> 1.007 | 82.831 -> 84.504 | CHECK (contrastVsBase, contrast3, lost0) |
| all | low-port | boss | orange | A1 | 4389 | 0 | 0 | 2.632 -> 2.632 | 152.882 -> 152.882 | CHECK (contrast3) |
| all | low-port | boss | orange | A2 | 4389 | 0 | 0 | 2.632 -> 2.632 | 152.882 -> 152.882 | CHECK (contrast3) |
| all | low-port | boss | orange | A3 | 4389 | 0 | 0 | 2.632 -> 2.632 | 152.882 -> 152.882 | CHECK (contrast3) |
| all | low-port | boss | orange | A4 | 4389 | 0 | 0 | 2.632 -> 2.632 | 152.882 -> 152.882 | CHECK (contrast3) |
| all | low-port | warn-o | orange | A1 | 2473 | 70 | 4 | 1.013 -> 1.011 | 57.28 -> 59.716 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-port | warn-o | orange | A2 | 2478 | 65 | 56 | 1.013 -> 1.011 | 57.158 -> 59.338 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-port | warn-o | orange | A3 | 2478 | 65 | 56 | 1.013 -> 1.011 | 57.158 -> 59.338 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-port | warn-o | orange | A4 | 2478 | 65 | 56 | 1.013 -> 1.011 | 57.158 -> 59.338 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-port | warn-r | orange | A1 | 16 | 0 | 0 | 1.003 -> 1.002 | 43.932 -> 44.508 | CHECK (contrastVsBase, contrast3, dRGB60) |
| all | low-port | warn-r | orange | A2 | 14 | 2 | 0 | 1.003 -> 1.002 | 43.932 -> 44.508 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-port | warn-r | orange | A3 | 14 | 2 | 0 | 1.003 -> 1.002 | 43.932 -> 44.508 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-port | warn-r | orange | A4 | 14 | 2 | 0 | 1.003 -> 1.002 | 43.932 -> 44.508 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | low-port | warn-r | red | A1 | 2304 | 96 | 10 | 1.028 -> 1.047 | 73.273 -> 77.846 | CHECK (contrast3, lost0) |
| all | low-port | warn-r | red | A2 | 2308 | 92 | 48 | 1.028 -> 1.047 | 73.027 -> 77.13 | CHECK (contrast3, lost0) |
| all | low-port | warn-r | red | A3 | 2308 | 92 | 48 | 1.028 -> 1.047 | 73.027 -> 77.13 | CHECK (contrast3, lost0) |
| all | low-port | warn-r | red | A4 | 2308 | 92 | 48 | 1.028 -> 1.047 | 73.027 -> 77.13 | CHECK (contrast3, lost0) |
| all | low-port | warn-ult | orange | A1 | 21 | 0 | 1 | 1.129 -> 1.124 | 41.629 -> 43.012 | CHECK (contrastVsBase, contrast3, dRGB60) |
| all | low-port | warn-ult | orange | A2 | 13 | 8 | 0 | 1.013 -> 1.049 | 41.629 -> 43.012 | CHECK (contrast3, dRGB60, lost0) |
| all | low-port | warn-ult | orange | A3 | 13 | 8 | 0 | 1.013 -> 1.049 | 41.629 -> 43.012 | CHECK (contrast3, dRGB60, lost0) |
| all | low-port | warn-ult | orange | A4 | 13 | 8 | 0 | 1.013 -> 1.049 | 41.629 -> 43.012 | CHECK (contrast3, dRGB60, lost0) |
| all | low-port | warn-ult | red | A1 | 2409 | 84 | 3 | 1.024 -> 1.058 | 72.512 -> 77.071 | CHECK (contrast3, lost0) |
| all | low-port | warn-ult | red | A2 | 2408 | 85 | 16 | 1.024 -> 1.052 | 72.409 -> 76.485 | CHECK (contrast3, lost0) |
| all | low-port | warn-ult | red | A3 | 2408 | 85 | 16 | 1.024 -> 1.052 | 72.409 -> 76.485 | CHECK (contrast3, lost0) |
| all | low-port | warn-ult | red | A4 | 2408 | 85 | 16 | 1.024 -> 1.052 | 72.409 -> 76.485 | CHECK (contrast3, lost0) |
| all | medium-land | blend-warn | orange | A1 | 2424 | 95 | 110 | 1.027 -> 1.018 | 69.757 -> 73.505 | CHECK (contrastVsBase, contrast3, lost0) |
| all | medium-land | blend-warn | orange | A2 | 2425 | 94 | 120 | 1.027 -> 1.018 | 69.757 -> 73.505 | CHECK (contrastVsBase, contrast3, lost0) |
| all | medium-land | blend-warn | red | A1 | 1 | 0 | 1 | 1.314 -> 1.299 | 48.549 -> 46.829 | CHECK (contrastVsBase, contrast3, dRGB60, dRGBVsBase) |
| all | medium-land | blend-warn | red | A2 | 1 | 0 | 1 | 1.314 -> 1.299 | 48.549 -> 46.829 | CHECK (contrastVsBase, contrast3, dRGB60, dRGBVsBase) |
| all | medium-land | boss | orange | A1 | 3626 | 0 | 0 | 2.393 -> 2.393 | 150.266 -> 150.266 | CHECK (contrast3) |
| all | medium-land | boss | orange | A2 | 3626 | 0 | 0 | 2.393 -> 2.394 | 150.266 -> 150.283 | CHECK (contrast3) |
| all | medium-land | boss | red | A1 | 3 | 0 | 0 | 1.974 -> 1.974 | 125.304 -> 125.304 | CHECK (contrast3) |
| all | medium-land | boss | red | A2 | 3 | 0 | 0 | 1.974 -> 1.974 | 125.304 -> 125.304 | CHECK (contrast3) |
| all | medium-land | warn-o | orange | A1 | 2123 | 17 | 18 | 1.054 -> 1.062 | 103.644 -> 102.572 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-land | warn-o | orange | A2 | 2127 | 13 | 296 | 1.054 -> 1.156 | 103.005 -> 103.126 | CHECK (contrast3, lost0) |
| all | medium-land | warn-o | red | A1 | 8 | 1 | 0 | 1.128 -> 1.132 | 104.336 -> 109.595 | CHECK (contrast3, lost0) |
| all | medium-land | warn-o | red | A2 | 4 | 5 | 1 | 1.128 -> 1.178 | 104.336 -> 109.595 | CHECK (contrast3, lost0) |
| all | medium-land | warn-r | orange | A1 | 15 | 10 | 7 | 1.006 -> 1.012 | 41.929 -> 41.929 | CHECK (contrast3, dRGB60, lost0) |
| all | medium-land | warn-r | orange | A2 | 15 | 10 | 35 | 1.006 -> 1.004 | 41.929 -> 49.193 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-land | warn-r | red | A1 | 2172 | 26 | 12 | 1.024 -> 1.022 | 103.116 -> 101.76 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| all | medium-land | warn-r | red | A2 | 2126 | 72 | 88 | 1.027 -> 1.051 | 103.402 -> 100.305 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-land | warn-ult | orange | A1 | 27 | 3 | 4 | 1.075 -> 1.039 | 43.046 -> 43.105 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-land | warn-ult | orange | A2 | 19 | 11 | 33 | 1.012 -> 1.005 | 41 -> 41.976 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-land | warn-ult | red | A1 | 2203 | 14 | 10 | 1.023 -> 1.023 | 95.321 -> 98.346 | CHECK (contrast3, lost0) |
| all | medium-land | warn-ult | red | A2 | 2167 | 50 | 63 | 1.023 -> 1.041 | 95.614 -> 95.697 | CHECK (contrast3, lost0) |
| all | medium-port | blend-warn | orange | A1 | 2751 | 16 | 13 | 1.032 -> 1.036 | 78.778 -> 84.297 | CHECK (contrast3, lost0) |
| all | medium-port | blend-warn | orange | A2 | 2751 | 16 | 20 | 1.032 -> 1.036 | 78.778 -> 84.297 | CHECK (contrast3, lost0) |
| all | medium-port | blend-warn | orange | A3 | 2728 | 39 | 9 | 1.032 -> 1.036 | 79.272 -> 85.563 | CHECK (contrast3, lost0) |
| all | medium-port | blend-warn | orange | A4 | 2728 | 39 | 9 | 1.032 -> 1.036 | 79.272 -> 85.563 | CHECK (contrast3, lost0) |
| all | medium-port | boss | orange | A1 | 5425 | 0 | 0 | 2.44 -> 2.44 | 150.715 -> 150.715 | CHECK (contrast3) |
| all | medium-port | boss | orange | A2 | 5425 | 0 | 0 | 2.44 -> 2.44 | 150.715 -> 150.715 | CHECK (contrast3) |
| all | medium-port | boss | orange | A3 | 5425 | 0 | 0 | 2.44 -> 2.44 | 150.715 -> 150.715 | CHECK (contrast3) |
| all | medium-port | boss | orange | A4 | 5425 | 0 | 0 | 2.44 -> 2.44 | 150.715 -> 150.715 | CHECK (contrast3) |
| all | medium-port | boss | red | A1 | 5 | 0 | 0 | 1.933 -> 1.933 | 124.238 -> 124.238 | CHECK (contrast3) |
| all | medium-port | boss | red | A2 | 5 | 0 | 0 | 1.933 -> 1.933 | 124.238 -> 124.238 | CHECK (contrast3) |
| all | medium-port | boss | red | A3 | 5 | 0 | 0 | 1.933 -> 1.933 | 124.238 -> 124.238 | CHECK (contrast3) |
| all | medium-port | boss | red | A4 | 5 | 0 | 0 | 1.933 -> 1.933 | 124.238 -> 124.238 | CHECK (contrast3) |
| all | medium-port | warn-o | orange | A1 | 2589 | 27 | 17 | 1.052 -> 1.067 | 105.09 -> 104.192 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-o | orange | A2 | 2592 | 24 | 318 | 1.052 -> 1.157 | 104.757 -> 104.929 | CHECK (contrast3, lost0) |
| all | medium-port | warn-o | orange | A3 | 2582 | 34 | 221 | 1.053 -> 1.163 | 104.781 -> 103.47 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-o | orange | A4 | 2582 | 34 | 221 | 1.053 -> 1.163 | 104.781 -> 103.47 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-o | red | A1 | 10 | 2 | 0 | 1.125 -> 1.126 | 103.962 -> 110.571 | CHECK (contrast3, lost0) |
| all | medium-port | warn-o | red | A2 | 5 | 7 | 0 | 1.127 -> 1.194 | 103.962 -> 110.571 | CHECK (contrast3, lost0) |
| all | medium-port | warn-o | red | A3 | 4 | 8 | 0 | 1.127 -> 1.167 | 103.962 -> 108.522 | CHECK (contrast3, lost0) |
| all | medium-port | warn-o | red | A4 | 4 | 8 | 0 | 1.127 -> 1.167 | 103.962 -> 108.522 | CHECK (contrast3, lost0) |
| all | medium-port | warn-r | orange | A1 | 22 | 1 | 6 | 1.032 -> 1.042 | 43.116 -> 41.785 | CHECK (contrast3, dRGB60, dRGBVsBase, lost0) |
| all | medium-port | warn-r | orange | A2 | 19 | 4 | 36 | 1.032 -> 1.042 | 40.792 -> 42.367 | CHECK (contrast3, dRGB60, lost0) |
| all | medium-port | warn-r | orange | A3 | 18 | 5 | 11 | 1.032 -> 1.029 | 40.792 -> 42.367 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-port | warn-r | orange | A4 | 18 | 5 | 11 | 1.032 -> 1.029 | 40.792 -> 42.367 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-port | warn-r | red | A1 | 2637 | 38 | 3 | 1.023 -> 1.022 | 102.908 -> 101.612 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-r | red | A2 | 2593 | 82 | 95 | 1.023 -> 1.052 | 102.22 -> 101.553 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-r | red | A3 | 2588 | 87 | 91 | 1.023 -> 1.052 | 102.738 -> 100.583 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-r | red | A4 | 2588 | 87 | 91 | 1.023 -> 1.052 | 102.738 -> 100.583 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-ult | orange | A1 | 33 | 4 | 4 | 1.035 -> 1.028 | 41.049 -> 42.048 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-port | warn-ult | orange | A2 | 22 | 15 | 31 | 1.035 -> 1.028 | 45.044 -> 49.193 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-port | warn-ult | orange | A3 | 22 | 15 | 10 | 1.035 -> 1.033 | 45.044 -> 49.193 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-port | warn-ult | orange | A4 | 22 | 15 | 10 | 1.035 -> 1.033 | 45.044 -> 49.193 | CHECK (contrastVsBase, contrast3, dRGB60, lost0) |
| all | medium-port | warn-ult | red | A1 | 2727 | 31 | 10 | 1.023 -> 1.025 | 96.141 -> 97.591 | CHECK (contrast3, lost0) |
| all | medium-port | warn-ult | red | A2 | 2677 | 81 | 68 | 1.023 -> 1.041 | 96.141 -> 95.431 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-ult | red | A3 | 2656 | 102 | 59 | 1.023 -> 1.039 | 97.591 -> 95.838 | CHECK (contrast3, dRGBVsBase, lost0) |
| all | medium-port | warn-ult | red | A4 | 2656 | 102 | 59 | 1.023 -> 1.039 | 97.591 -> 95.838 | CHECK (contrast3, dRGBVsBase, lost0) |
| core | low-land | blend-warn | orange | A1 | 1450 | 2 | 3 | 1.011 -> 1.008 | 109.444 -> 111.149 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-land | blend-warn | orange | A2 | 1450 | 2 | 4 | 1.011 -> 1.008 | 109.444 -> 111.149 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-land | blend-warn | orange | A3 | 1450 | 2 | 4 | 1.011 -> 1.008 | 109.444 -> 111.149 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-land | blend-warn | orange | A4 | 1450 | 2 | 4 | 1.011 -> 1.008 | 109.444 -> 111.149 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-land | boss | orange | A1 | 2658 | 0 | 0 | 2.735 -> 2.735 | 175.699 -> 175.699 | CHECK (contrast3) |
| core | low-land | boss | orange | A2 | 2658 | 0 | 0 | 2.735 -> 2.735 | 175.699 -> 175.699 | CHECK (contrast3) |
| core | low-land | boss | orange | A3 | 2658 | 0 | 0 | 2.735 -> 2.735 | 175.699 -> 175.699 | CHECK (contrast3) |
| core | low-land | boss | orange | A4 | 2658 | 0 | 0 | 2.735 -> 2.735 | 175.699 -> 175.699 | CHECK (contrast3) |
| core | low-land | warn-o | orange | A1 | 1490 | 2 | 2 | 1.033 -> 1.022 | 103.034 -> 109.343 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-land | warn-o | orange | A2 | 1491 | 1 | 5 | 1.033 -> 1.023 | 103.005 -> 108.361 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-land | warn-o | orange | A3 | 1491 | 1 | 5 | 1.033 -> 1.023 | 103.005 -> 108.361 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-land | warn-o | orange | A4 | 1491 | 1 | 5 | 1.033 -> 1.023 | 103.005 -> 108.361 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-land | warn-r | red | A1 | 1443 | 2 | 1 | 1.028 -> 1.047 | 114.337 -> 119.746 | CHECK (contrast3, lost0) |
| core | low-land | warn-r | red | A2 | 1443 | 2 | 3 | 1.028 -> 1.046 | 114.337 -> 119.407 | CHECK (contrast3, lost0) |
| core | low-land | warn-r | red | A3 | 1443 | 2 | 3 | 1.028 -> 1.046 | 114.337 -> 119.407 | CHECK (contrast3, lost0) |
| core | low-land | warn-r | red | A4 | 1443 | 2 | 3 | 1.028 -> 1.046 | 114.337 -> 119.407 | CHECK (contrast3, lost0) |
| core | low-land | warn-ult | red | A1 | 1528 | 0 | 3 | 1.023 -> 1.055 | 112.579 -> 121.078 | CHECK (contrast3) |
| core | low-land | warn-ult | red | A2 | 1528 | 0 | 6 | 1.023 -> 1.051 | 112.579 -> 116.88 | CHECK (contrast3) |
| core | low-land | warn-ult | red | A3 | 1528 | 0 | 6 | 1.023 -> 1.051 | 112.579 -> 116.88 | CHECK (contrast3) |
| core | low-land | warn-ult | red | A4 | 1528 | 0 | 6 | 1.023 -> 1.051 | 112.579 -> 116.88 | CHECK (contrast3) |
| core | low-port | blend-warn | orange | A1 | 1762 | 0 | 4 | 1.009 -> 1.006 | 108.42 -> 110.567 | CHECK (contrastVsBase, contrast3) |
| core | low-port | blend-warn | orange | A2 | 1762 | 0 | 7 | 1.009 -> 1.006 | 108.42 -> 110.567 | CHECK (contrastVsBase, contrast3) |
| core | low-port | blend-warn | orange | A3 | 1762 | 0 | 7 | 1.009 -> 1.006 | 108.42 -> 110.567 | CHECK (contrastVsBase, contrast3) |
| core | low-port | blend-warn | orange | A4 | 1762 | 0 | 7 | 1.009 -> 1.006 | 108.42 -> 110.567 | CHECK (contrastVsBase, contrast3) |
| core | low-port | boss | orange | A1 | 3962 | 0 | 0 | 2.744 -> 2.744 | 175.699 -> 175.699 | CHECK (contrast3) |
| core | low-port | boss | orange | A2 | 3962 | 0 | 0 | 2.744 -> 2.744 | 175.699 -> 175.699 | CHECK (contrast3) |
| core | low-port | boss | orange | A3 | 3962 | 0 | 0 | 2.744 -> 2.744 | 175.699 -> 175.699 | CHECK (contrast3) |
| core | low-port | boss | orange | A4 | 3962 | 0 | 0 | 2.744 -> 2.744 | 175.699 -> 175.699 | CHECK (contrast3) |
| core | low-port | warn-o | orange | A1 | 1801 | 1 | 4 | 1.034 -> 1.023 | 103.562 -> 109.736 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-port | warn-o | orange | A2 | 1800 | 2 | 11 | 1.034 -> 1.023 | 103.562 -> 109.704 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-port | warn-o | orange | A3 | 1800 | 2 | 11 | 1.034 -> 1.023 | 103.562 -> 109.704 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-port | warn-o | orange | A4 | 1800 | 2 | 11 | 1.034 -> 1.023 | 103.562 -> 109.704 | CHECK (contrastVsBase, contrast3, lost0) |
| core | low-port | warn-r | red | A1 | 1752 | 0 | 1 | 1.029 -> 1.047 | 114.761 -> 119.975 | CHECK (contrast3) |
| core | low-port | warn-r | red | A2 | 1752 | 0 | 9 | 1.029 -> 1.047 | 114.761 -> 119.34 | CHECK (contrast3) |
| core | low-port | warn-r | red | A3 | 1752 | 0 | 9 | 1.029 -> 1.047 | 114.761 -> 119.34 | CHECK (contrast3) |
| core | low-port | warn-r | red | A4 | 1752 | 0 | 9 | 1.029 -> 1.047 | 114.761 -> 119.34 | CHECK (contrast3) |
| core | low-port | warn-ult | red | A1 | 1863 | 2 | 0 | 1.022 -> 1.058 | 114.022 -> 121.598 | CHECK (contrast3, lost0) |
| core | low-port | warn-ult | red | A2 | 1863 | 2 | 4 | 1.022 -> 1.053 | 114.022 -> 117.805 | CHECK (contrast3, lost0) |
| core | low-port | warn-ult | red | A3 | 1863 | 2 | 4 | 1.022 -> 1.053 | 114.022 -> 117.805 | CHECK (contrast3, lost0) |
| core | low-port | warn-ult | red | A4 | 1863 | 2 | 4 | 1.022 -> 1.053 | 114.022 -> 117.805 | CHECK (contrast3, lost0) |
| core | medium-land | blend-warn | orange | A1 | 748 | 13 | 9 | 1.023 -> 1.013 | 98.102 -> 104.398 | CHECK (contrastVsBase, contrast3, lost0) |
| core | medium-land | blend-warn | orange | A2 | 747 | 14 | 11 | 1.023 -> 1.013 | 98.102 -> 104.398 | CHECK (contrastVsBase, contrast3, lost0) |
| core | medium-land | boss | orange | A1 | 1213 | 0 | 0 | 2.737 -> 2.737 | 192.712 -> 192.712 | CHECK (contrast3) |
| core | medium-land | boss | orange | A2 | 1212 | 1 | 1 | 2.737 -> 2.737 | 192.712 -> 192.712 | CHECK (contrast3, lost0) |
| core | medium-land | warn-o | orange | A1 | 1030 | 39 | 88 | 1.037 -> 1.035 | 138.658 -> 137.237 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| core | medium-land | warn-o | orange | A2 | 470 | 599 | 57 | 1.018 -> 1.048 | 133.679 -> 113.811 | CHECK (contrast3, dRGBVsBase, lost0) |
| core | medium-land | warn-r | orange | A1 | 0 | 0 | 1 | - -> - | - -> - | CHECK (contrastVsBase, contrast3, dRGB60, dRGBVsBase) |
| core | medium-land | warn-r | orange | A2 | 0 | 0 | 2 | - -> - | - -> - | CHECK (contrastVsBase, contrast3, dRGB60, dRGBVsBase) |
| core | medium-land | warn-r | red | A1 | 189 | 27 | 17 | 1.053 -> 1.042 | 120.37 -> 119.176 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| core | medium-land | warn-r | red | A2 | 37 | 179 | 1 | 1.291 -> 1.207 | 136.569 -> 141.089 | CHECK (contrastVsBase, contrast3, lost0) |
| core | medium-land | warn-ult | red | A1 | 105 | 35 | 19 | 1.066 -> 1.037 | 122.756 -> 121.659 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| core | medium-land | warn-ult | red | A2 | 22 | 118 | 9 | 1.282 -> 1.297 | 142.552 -> 148.047 | CHECK (contrast3, lost0) |
| core | medium-port | blend-warn | orange | A1 | 1078 | 69 | 13 | 1.067 -> 1.106 | 99.97 -> 103.102 | CHECK (contrast3, lost0) |
| core | medium-port | blend-warn | orange | A2 | 1078 | 69 | 13 | 1.067 -> 1.106 | 99.97 -> 103.102 | CHECK (contrast3, lost0) |
| core | medium-port | blend-warn | orange | A3 | 1042 | 105 | 9 | 1.066 -> 1.105 | 100.01 -> 105.328 | CHECK (contrast3, lost0) |
| core | medium-port | blend-warn | orange | A4 | 1042 | 105 | 9 | 1.066 -> 1.105 | 100.01 -> 105.328 | CHECK (contrast3, lost0) |
| core | medium-port | boss | orange | A1 | 1748 | 0 | 0 | 2.776 -> 2.776 | 192.712 -> 192.712 | CHECK (contrast3) |
| core | medium-port | boss | orange | A2 | 1748 | 0 | 1 | 2.776 -> 2.776 | 192.712 -> 192.712 | CHECK (contrast3) |
| core | medium-port | boss | orange | A3 | 1748 | 0 | 1 | 2.776 -> 2.776 | 192.712 -> 192.712 | CHECK (contrast3) |
| core | medium-port | boss | orange | A4 | 1748 | 0 | 1 | 2.776 -> 2.776 | 192.712 -> 192.712 | CHECK (contrast3) |
| core | medium-port | warn-o | orange | A1 | 1194 | 41 | 107 | 1.036 -> 1.042 | 138.488 -> 138.347 | CHECK (contrast3, dRGBVsBase, lost0) |
| core | medium-port | warn-o | orange | A2 | 478 | 757 | 75 | 1.017 -> 1.042 | 118.377 -> 110.589 | CHECK (contrast3, dRGBVsBase, lost0) |
| core | medium-port | warn-o | orange | A3 | 473 | 762 | 60 | 1.017 -> 1.053 | 119.771 -> 115.139 | CHECK (contrast3, dRGBVsBase, lost0) |
| core | medium-port | warn-o | orange | A4 | 473 | 762 | 60 | 1.017 -> 1.053 | 119.771 -> 115.139 | CHECK (contrast3, dRGBVsBase, lost0) |
| core | medium-port | warn-r | orange | A2 | 0 | 0 | 1 | - -> - | - -> - | CHECK (contrastVsBase, contrast3, dRGB60, dRGBVsBase) |
| core | medium-port | warn-r | orange | A3 | 0 | 0 | 3 | - -> - | - -> - | CHECK (contrastVsBase, contrast3, dRGB60, dRGBVsBase) |
| core | medium-port | warn-r | orange | A4 | 0 | 0 | 1 | - -> - | - -> - | CHECK (contrastVsBase, contrast3, dRGB60, dRGBVsBase) |
| core | medium-port | warn-r | red | A1 | 241 | 33 | 37 | 1.092 -> 1.046 | 120.582 -> 119.482 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| core | medium-port | warn-r | red | A2 | 64 | 210 | 3 | 1.31 -> 1.298 | 147.367 -> 153.912 | CHECK (contrastVsBase, contrast3, lost0) |
| core | medium-port | warn-r | red | A3 | 65 | 209 | 4 | 1.31 -> 1.276 | 147.367 -> 155.567 | CHECK (contrastVsBase, contrast3, lost0) |
| core | medium-port | warn-r | red | A4 | 65 | 209 | 4 | 1.31 -> 1.276 | 147.367 -> 155.567 | CHECK (contrastVsBase, contrast3, lost0) |
| core | medium-port | warn-ult | red | A1 | 148 | 26 | 32 | 1.11 -> 1.069 | 120.723 -> 120.175 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| core | medium-port | warn-ult | red | A2 | 29 | 145 | 8 | 1.281 -> 1.015 | 134.781 -> 134.663 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| core | medium-port | warn-ult | red | A3 | 31 | 143 | 40 | 1.281 -> 1.031 | 134.781 -> 133.72 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
| core | medium-port | warn-ult | red | A4 | 31 | 143 | 40 | 1.281 -> 1.031 | 134.781 -> 133.72 | CHECK (contrastVsBase, contrast3, dRGBVsBase, lost0) |
