# Project sources and attribution

The MIT license at the root covers original ContactLab code and original documentation. Third-party assets and code retain their original terms.

- **UR5e model and meshes** · The project uses a local mjctrl copy of the [MuJoCo Menagerie UR5e assets](https://github.com/google-deepmind/mujoco_menagerie/tree/main/universal_robots_ur5e), derived from ROS Industrial's ur_e_description. See [BSD-3-Clause](licenses/ur5e.txt). The upstream commit of the local copy was not recorded. See the source repository for hashes of the original model files.
- **mjctrl** · See the [Apache-2.0 notice](licenses/mjctrl.txt) and [upstream examples](https://github.com/kevinzakka/mjctrl). The simulation constructs the tool, changes the actuator representation and adds a workpiece at runtime.
- **Offline viewer** · The separate offline teaching archive includes the Three.js MIT notice in vendor/LICENSE. Model notices accompany the files inside each download.
- The external Python dependencies listed in requirements.txt have their own licenses. No Python environment, commercial robot SDK or private policy weights are distributed in this checkout.
