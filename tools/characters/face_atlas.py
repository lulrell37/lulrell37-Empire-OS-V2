# Photo -> face atlas for the 3D head. node-free python (cv2 + mediapipe FaceLandmarker):
#   python3 face_atlas.py <photo.jpg> <out.png> <landmarks.json> <id>
# The photo is warped (eyes + mouth -> fixed spots) into a 512x512 atlas: eyes at (0.35,0.38) / (0.65,0.38), mouth at (0.5,0.68),
# then given a soft Sims-style finish (edge-preserving smoothing, a touch more colour). bake_face.py wraps the atlas onto the head mesh.
import sys, json, cv2, numpy as np
photo, out, lmf, cid = sys.argv[1:5]
lm = np.array(json.load(open(lmf))[cid], dtype=np.float32)
im = cv2.imread(photo)
iris_r, iris_l = lm[468:473].mean(0), lm[473:478].mean(0)      # subject's right eye is on the image's left
if iris_r[0] > iris_l[0]: iris_r, iris_l = iris_l, iris_r
mouth = (lm[13] + lm[14]) / 2
src = np.array([iris_r, iris_l, mouth], dtype=np.float32)
S = 512
dst = np.array([[0.35, 0.38], [0.65, 0.38], [0.5, 0.68]], dtype=np.float32) * S
M = cv2.getAffineTransform(src, dst)
atlas = cv2.warpAffine(im, M, (S, S), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
sm = cv2.bilateralFilter(atlas, 9, 40, 9); sm = cv2.bilateralFilter(sm, 7, 30, 7)
hsv = cv2.cvtColor(sm, cv2.COLOR_BGR2HSV).astype(np.float32); hsv[..., 1] = np.clip(hsv[..., 1] * 1.08, 0, 255)
atlas = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)
cv2.imwrite(out, atlas)
# skin tone of this person: median of patches at the cheek / nose-side landmarks of the ORIGINAL photo (atlas patches landed on hair or a hand)
fw = float(lm[:, 0].max() - lm[:, 0].min()); r = max(2, int(0.035 * fw)); pts = []
for k in (50, 280, 205, 425, 117, 346):
    x, y = int(lm[k][0]), int(lm[k][1]); p = im[max(0, y-r):y+r, max(0, x-r):x+r].reshape(-1, 3).astype(np.float32)
    if len(p): pts.append(np.median(p, axis=0)[::-1] / 255)
c = np.median(pts, axis=0)
print(json.dumps({"cheek": [float(x) for x in c]}))
