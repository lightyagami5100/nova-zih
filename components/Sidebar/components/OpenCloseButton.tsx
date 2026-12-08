interface Props {
  onClick: () => void;
  side: 'left' | 'right';
}

export const CloseSidebarButton = ({ onClick }: Props) => {
  return (
    <div
      onClick={onClick}
      className="fixed inset-0 z-30 bg-black/45 backdrop-blur-xs xl:hidden"
    />
  );
};

export const OpenSidebarButton = (_props: Props) => {
  return null;
};
