// platforms/h5 下的文件只参与 H5 编译
export function bind() {
  document.body.classList.add('h5');
  window.addEventListener('resize', () => {});
}
